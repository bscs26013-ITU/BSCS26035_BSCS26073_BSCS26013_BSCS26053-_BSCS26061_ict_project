import json
import os
import threading
import time
from contextlib import asynccontextmanager
from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI, File, Form, Request, UploadFile
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import Literal

import rag


def warm():
    try:
        rag.ensure_index()
    except Exception:
        pass


@asynccontextmanager
async def lifespan(_):
    threading.Thread(target=warm, daemon=True).start()
    yield


app = FastAPI(lifespan=lifespan)
WEB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "web")


class Msg(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatReq(BaseModel):
    messages: list[Msg]
    lang: Literal["auto", "en", "ur", "roman"] = "auto"
    ui: Literal["en", "ur", "roman"] = "en"


LIMIT_MSG = {
    "en": "You've asked a lot in a short time. Try again in {n} seconds.",
    "ur": "آپ نے تھوڑے وقت میں بہت زیادہ سوال پوچھ لیے ہیں۔ {n} سیکنڈ بعد دوبارہ کوشش کریں۔",
    "roman": "Aap ne thodi der mein bohat zyada sawal pooch liye hain. {n} second baad dobara koshish karein.",
}
HITS = {}
HITS_LOCK = threading.Lock()


def client_ip(request):
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def limited(request, bucket, rules):
    key = (bucket, client_ip(request))
    now = time.time()
    with HITS_LOCK:
        if len(HITS) > 5000:
            for k in [k for k, v in HITS.items() if not v or now - v[-1] > 86400]:
                del HITS[k]
        hits = [t for t in HITS.get(key, []) if now - t < 86400]
        wait = 0
        for count, window in rules:
            recent = [t for t in hits if now - t < window]
            if len(recent) >= count:
                wait = max(wait, int(recent[-count] + window - now) + 1)
        if not wait:
            hits.append(now)
        HITS[key] = hits
    return wait


def sse(event, data):
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


@app.get("/api/health")
def health():
    try:
        rag.ensure_index()
    except Exception:
        pass
    return {
        "ready": rag._index is not None,
        "has_key": bool(os.getenv("GEMINI_API_KEY")),
        "sections": len(rag.sections()),
    }


@app.get("/api/sections")
def sections():
    return rag.sections()


@app.post("/api/chat")
def chat(req: ChatReq, request: Request):
    wait = limited(request, "chat", [(8, 60), (60, 86400)])
    if wait:
        msg = {"message": LIMIT_MSG[req.ui].format(n=wait), "retry_after": wait}
        return StreamingResponse(
            iter([sse("error", msg)]), media_type="text/event-stream", headers={"Cache-Control": "no-cache"}
        )
    msgs = [{"role": m.role, "content": m.content[:2000]} for m in req.messages[-10:]]
    msgs = [m for m in msgs if m["content"].strip()]
    while msgs and msgs[0]["role"] != "user":
        msgs.pop(0)

    def gen():
        if not msgs or msgs[-1]["role"] != "user":
            yield sse("error", {"message": "Type a question first."})
            return
        for event, data in rag.answer_stream(msgs, req.lang):
            yield sse(event, data)
            if event == "error":
                return

    return StreamingResponse(
        gen(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}
    )


@app.post("/api/transcribe")
async def transcribe(request: Request, audio: UploadFile = File(...), ui: Literal["en", "ur", "roman"] = Form("en")):
    wait = limited(request, "transcribe", [(5, 60)])
    if wait:
        return JSONResponse(
            {"error": LIMIT_MSG[ui].format(n=wait), "retry_after": wait}, status_code=429, headers={"Retry-After": str(wait)}
        )
    data = await audio.read(4 * 1024 * 1024 + 1)
    if len(data) > 4 * 1024 * 1024:
        return JSONResponse({"error": "Audio is too large. Keep it under 4 MB."}, status_code=413)
    if not data:
        return JSONResponse({"error": "No audio received."}, status_code=400)
    mime = audio.content_type or ""
    if not mime.startswith("audio/") and not mime.startswith("video/"):
        ext = (audio.filename or "").rsplit(".", 1)[-1].lower()
        mime = {"ogg": "audio/ogg", "wav": "audio/wav", "mp4": "audio/mp4", "m4a": "audio/mp4"}.get(ext, "audio/webm")
    try:
        return {"text": rag.transcribe(data, mime)}
    except Exception as e:
        return JSONResponse({"error": rag.plain_error(e)}, status_code=502)


app.mount("/", StaticFiles(directory=WEB, html=True), name="web")

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8000)
