from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import re

app = FastAPI(title="Zoom Meet AI Service")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:5000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class TranscriptRequest(BaseModel):
    transcript: str
    title: str = "Meeting"


@app.get("/")
def health_check():
    return {"status": "ok", "service": "Zoom Meet AI Service"}


@app.post("/summarize")
def summarize_meeting(data: TranscriptRequest):
    text = data.transcript.strip()
    if not text:
        return {
            "summary": "No transcript text was provided.",
            "action_items": [],
        }

    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+", text) if s.strip()]
    summary = " ".join(sentences[:3])

    action_keywords = (
        "will", "need to", "should", "todo", "to-do", "action",
        "follow up", "deadline", "assigned", "finish", "send", "update",
    )
    action_items = [
        s for s in sentences if any(kw in s.lower() for kw in action_keywords)
    ]

    return {
        "title": data.title,
        "summary": summary,
        "action_items": action_items[:5],
        "word_count": len(text.split()),
    }