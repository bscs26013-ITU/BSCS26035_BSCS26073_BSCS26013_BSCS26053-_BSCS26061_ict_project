import json
import os
import time
from dotenv import load_dotenv

load_dotenv()

import rag

secs = rag.load_sections()
assert len(secs) == 36, len(secs)
assert [s["number"] for s in secs] == [str(i) for i in range(1, 37)]
assert "landlord" in secs[11]["title"].lower(), secs[11]["title"]
print("sections OK")

if not os.getenv("GEMINI_API_KEY"):
    print("SKIPPED: GEMINI_API_KEY not set")
else:
    cases = [
        ("evict without notice", ["15"]),
        ("late paying rent", ["7", "15"]),
        ("cut off my electricity", ["12"]),
        ("how long does a rent case take", ["27"]),
        ("sublet my shop", ["11"]),
        ("landlord refuses to take rent", ["20"]),
        ("landlord enter my house anytime", ["12", "13"]),
        ("increase rent anytime", ["6"]),
        ("security deposit", ["6"]),
        ("landlord sold the house", ["30"]),
    ]
    results = []
    for q, exp in cases:
        time.sleep(4)
        got = [s["number"] for s in rag.search([{"role": "user", "content": q}], "en")]
        results.append({"question": q, "expected": exp, "retrieved": got, "pass": any(e in got for e in exp)})
    q = "What is the punishment for theft?"
    text = "".join(d["text"] for e, d in rag.answer_stream([{"role": "user", "content": q}], "en") if e == "token")
    results.append({"question": q, "expected": ["couldn't find"], "retrieved": [text[:80]], "pass": "couldn't find" in text})
    for q, cite in [
        ("kya malik makan bina notice ke nikal sakta hai?", "Section 15"),
        ("کیا مالک مکان جب چاہے کرایہ بڑھا سکتا ہے؟", "Section 6"),
    ]:
        time.sleep(15)
        text = "".join(d["text"] for e, d in rag.answer_stream([{"role": "user", "content": q}], "auto") if e == "token")
        refused = any(r in text for r in (rag.REFUSAL, rag.REFUSAL_ROMAN, rag.REFUSAL_UR))
        results.append({"question": q, "expected": [cite], "retrieved": [text[:80]], "pass": cite in text and not refused})
    for r in results:
        print("PASS" if r["pass"] else "FAIL", "|", r["question"], "|", r["expected"], "|", r["retrieved"])
    total = sum(r["pass"] for r in results)
    print(f"TOTAL {total}/{len(results)}")
    os.makedirs("docs", exist_ok=True)
    with open("docs/test-results.json", "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2, ensure_ascii=False)
