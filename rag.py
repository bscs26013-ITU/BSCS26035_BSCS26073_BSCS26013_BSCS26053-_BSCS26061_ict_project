import itertools
import json
import math
import os
import re
import threading
import time
from google import genai
from google.genai import types, errors

CHAT_MODEL = os.getenv("CHAT_MODEL", "gemini-3.5-flash-lite")
EMBED_MODEL = os.getenv("EMBED_MODEL", "gemini-embedding-001")
PDF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "act.pdf")
INDEX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "index.json")
MARKER = "###FOLLOWUPS###"
REFUSAL = "I couldn't find this in the Punjab Rented Premises Act 2009."
REFUSAL_ROMAN = "Mujhe yeh baat Punjab Rented Premises Act 2009 mein nahin mili."
REFUSAL_UR = "مجھے یہ بات پنجاب رینٹڈ پریمائسز ایکٹ 2009 میں نہیں ملی۔"
HEAD = re.compile(r"(?m)^(\d{1,2})\.\s+([A-Z][^.–]{2,130}?)\.–")

_sections = None
_index = None
_client = None
_lock = threading.Lock()


class UserError(Exception):
    pass


def load_sections(pdf=PDF):
    from pypdf import PdfReader

    text = "\n".join(p.extract_text() or "" for p in PdfReader(pdf).pages)
    i = text.find("It is hereby enacted as follows")
    body = text[i:] if i >= 0 else text
    ms = list(HEAD.finditer(body))
    out = []
    for n, m in enumerate(ms):
        end = ms[n + 1].start() if n + 1 < len(ms) else len(body)
        chunk = re.sub(r"\s+", " ", body[m.start():end]).strip()
        chunk = re.sub(r"(?<=[.;:\u2013\u2014]) (\(\d{1,2}\) )", r"\n\n\1", chunk)
        chunk = re.sub(r"([:;]|; and|; or) (\([a-z]{1,3}\) )", r"\1\n\2", chunk)
        out.append({"number": m.group(1), "title": m.group(2).strip(), "text": chunk})
    return out


def read_index():
    try:
        with open(INDEX, encoding="utf-8") as f:
            idx = json.load(f)
    except Exception:
        return None
    ok = isinstance(idx, list) and len(idx) == 36 and all(
        {"number", "title", "text", "vector"} <= set(e) for e in idx
    )
    return idx if ok else None


def strip(idx):
    return [{"number": e["number"], "title": e["title"], "text": e["text"]} for e in idx]


def sections():
    global _sections
    if _sections is None:
        idx = read_index()
        _sections = strip(idx) if idx else load_sections()
    return _sections


def client():
    global _client
    key = os.getenv("GEMINI_API_KEY")
    if not key:
        raise UserError("No Gemini API key is set. Add GEMINI_API_KEY to the .env file and restart.")
    if _client is None:
        _client = genai.Client(api_key=key)
    return _client


def plain_error(e):
    if isinstance(e, UserError):
        return str(e)
    if isinstance(e, errors.APIError):
        code = getattr(e, "code", None)
        msg = str(e).lower()
        if code == 429:
            return "Too many questions right now on this free key. Please wait about a minute and try again."
        if code == 404 or "not found" in msg:
            return "The AI model was not found. Set CHAT_MODEL in the .env file to a model your key can use."
        if code in (400, 401, 403) and ("api key" in msg or "api_key" in msg or code in (401, 403)):
            return "The Gemini API key is missing or invalid. Check GEMINI_API_KEY in the .env file."
        if code and code >= 500:
            return "The AI service is having trouble. Try again in a moment."
        return "The AI service returned an error. Try again."
    return "Something went wrong. Try again."


def retry(fn):
    try:
        return fn()
    except errors.APIError as e:
        if getattr(e, "code", None) not in (429, 500, 503):
            raise
        m = re.search(r"retry in ([\d.]+)s", str(e))
        time.sleep(min(float(m.group(1)) if m else 3, 10))
        return fn()


def embed(texts, task):
    r = retry(lambda: client().models.embed_content(
        model=EMBED_MODEL,
        contents=texts,
        config=types.EmbedContentConfig(task_type=task, output_dimensionality=768),
    ))
    return [e.values for e in r.embeddings]


def matches_pdf(idx):
    if not os.path.exists(PDF):
        return True
    try:
        return strip(idx) == load_sections()
    except Exception:
        return True


def ensure_index():
    global _index, _sections
    if _index is not None:
        return _index
    with _lock:
        if _index is not None:
            return _index
        idx = read_index()
        if idx and not matches_pdf(idx):
            idx = None
        if not idx:
            secs = load_sections()
            client()
            vecs = embed([f"Section {s['number']}. {s['title']}. {s['text']}" for s in secs], "RETRIEVAL_DOCUMENT")
            idx = [dict(s, vector=[round(x, 6) for x in v]) for s, v in zip(secs, vecs)]
            try:
                os.makedirs(os.path.dirname(INDEX), exist_ok=True)
                with open(INDEX, "w", encoding="utf-8") as f:
                    json.dump(idx, f, ensure_ascii=False, separators=(",", ":"))
            except OSError:
                pass
        _sections = strip(idx)
        _index = idx
        return idx


def cosine(a, b):
    d = sum(x * y for x, y in zip(a, b))
    return d / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)) or 1)


def retrieve(question, k=4, extra=None):
    idx = ensure_index()
    queries = [question] + ([extra] if extra and extra != question else [])
    score = {}
    for q in embed(queries, "RETRIEVAL_QUERY"):
        ranked = sorted(idx, key=lambda e: cosine(q, e["vector"]), reverse=True)[: k * 2]
        for rank, e in enumerate(ranked):
            score[e["number"]] = score.get(e["number"], 0) + 1 / (60 + rank)
    by = {e["number"]: e for e in idx}
    return [strip([by[n]])[0] for n in sorted(score, key=score.get, reverse=True)[:k]]


def search(messages, lang="auto", k=4):
    return retrieve(messages[-1]["content"], k, standalone_query(messages, lang))


def standalone_query(messages, lang):
    last = messages[-1]["content"]
    convo = "\n".join(f"{m['role']}: {m['content']}" for m in messages[-6:])
    prompt = (
        "Rewrite the user's latest question as one standalone English search query about "
        "rented premises law (tenant, landlord, rent, eviction). Resolve references using the conversation. "
        "Use the wording a Pakistani rent law would use (for example enhancement of rent, ejectment, tenancy agreement, security, sub-letting, Rent Tribunal). The user may write English, Urdu or Roman Urdu. Output only the query.\n\n" + convo
    )
    try:
        r = retry(lambda: client().models.generate_content(
            model=CHAT_MODEL, contents=prompt, config=types.GenerateContentConfig(temperature=0)
        ))
        q = (r.text or "").strip()
        return q or last
    except Exception:
        return last


LANG_RULE = {
    "en": "Reply in English.",
    "ur": "Reply in Urdu script.",
    "roman": "Reply in Roman Urdu (Urdu written in Latin letters).",
    "auto": "Reply in the same language and script as the user's last message. If it is English, reply in English. If it is Urdu in Arabic-style script, reply in Urdu script. If it is Urdu written in Latin letters, reply in Roman Urdu and do not use Urdu script. Never switch language or script.",
}


def system_prompt(lang, secs):
    ctx = "\n\n".join(f"Section {s['number']}. {s['title']}\n{s['text']}" for s in secs)
    return (
        "You answer questions about the Punjab Rented Premises Act 2009 (Pakistan).\n"
        "Answer ONLY from the sections given below. Never use outside knowledge.\n"
        "Cite sections as (Section 12) or (Sections 7 and 15), always in English words and digits, even when the reply is in Urdu or Roman Urdu.\n"
        "Use simple words. Keep the answer under 150 words.\n"
        f"{LANG_RULE.get(lang, LANG_RULE['auto'])}\n"
        "Refuse only when none of the sections is relevant to the question. If a section covers the question even partly, answer from it and cite it; never refuse then.\n"
        "When refusing, the whole answer is the one refusal line for the reply language and script, then the closing line:\n"
        f"- English reply: {REFUSAL}\n- Roman Urdu reply: {REFUSAL_ROMAN}\n- Urdu script reply: {REFUSAL_UR}\n"
        "End the answer with one short line saying this is general information, not legal advice, in the reply language.\n"
        f"Then on a new line write {MARKER} followed by up to 3 short follow-up questions the Act can answer, "
        "one per line, in the reply language. Write none after a refusal.\n\n"
        f"SECTIONS:\n{ctx}"
    )


def parse_followups(text):
    qs = []
    for line in text.splitlines():
        line = re.sub(r"^\s*(?:[-*•]|\d+[.)])\s*", "", line).strip()
        if line and line.lower().strip(".") not in ("none", "n/a", "-") and line.endswith(("?", "؟")):
            qs.append(line)
    return qs[:3]


ARABIC = re.compile(r"[\u0600-\u06FF]")
ROMAN_WORDS = set(
    "hai hain kya ka ke ki mera meri mere mujhe nahi nahin sakta sakti kar karna ho se ko ghar kiraya malik makan "
    "aur par mein bina agar kaun kab kitna kyun jab chahe bhi tha thi".split()
)


def resolve_lang(messages, lang):
    if lang != "auto":
        return lang
    last = messages[-1]["content"]
    if ARABIC.search(last):
        return "ur"
    words = re.findall(r"[a-z]+", last.lower())
    if sum(w in ROMAN_WORDS for w in words) >= 2 or (words and sum(w in ROMAN_WORDS for w in words) / len(words) > 0.25):
        return "roman"
    return "en"


def answer_stream(messages, lang="auto"):
    try:
        lang = resolve_lang(messages, lang)
        secs = search(messages, lang)
        yield "sources", {"sections": secs}
        contents = [
            types.Content(
                role="user" if m["role"] == "user" else "model",
                parts=[types.Part.from_text(text=m["content"])],
            )
            for m in messages
        ]
        cfg = types.GenerateContentConfig(system_instruction=system_prompt(lang, secs), temperature=0.2)

        def open_stream():
            it = iter(client().models.generate_content_stream(model=CHAT_MODEL, contents=contents, config=cfg))
            first = next(it, None)
            return itertools.chain([first] if first else [], it)

        stream = retry(open_stream)
        buf = ""
        tail = None
        for chunk in stream:
            t = chunk.text or ""
            if not t:
                continue
            if tail is not None:
                tail += t
                continue
            buf += t
            i = buf.find(MARKER)
            if i >= 0:
                if buf[:i]:
                    yield "token", {"text": buf[:i].rstrip()}
                tail = buf[i + len(MARKER):]
                buf = ""
                continue
            keep = 0
            for n in range(min(len(MARKER) - 1, len(buf)), 0, -1):
                if MARKER.startswith(buf[-n:]):
                    keep = n
                    break
            out = buf[: len(buf) - keep]
            if out:
                yield "token", {"text": out}
            buf = buf[len(buf) - keep:]
        if tail is None and buf:
            yield "token", {"text": buf}
        yield "followups", {"questions": parse_followups(tail or "")}
        yield "done", {}
    except Exception as e:
        yield "error", {"message": plain_error(e)}


def transcribe(data, mime):
    mime = (mime or "audio/webm").split(";")[0]
    r = retry(lambda: client().models.generate_content(
        model=CHAT_MODEL,
        contents=[
            types.Part.from_bytes(data=data, mime_type=mime),
            "Transcribe this audio verbatim. Write Urdu in Urdu script. If the speaker mixes in English, keep the English words. Output only the transcript.",
        ],
        config=types.GenerateContentConfig(temperature=0),
    ))
    return (r.text or "").strip()
