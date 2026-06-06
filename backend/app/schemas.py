from __future__ import annotations

from typing import Any, List, Optional

from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=8000)
    session_id: str = Field(default="default", min_length=1, max_length=128)


class ToolEvent(BaseModel):
    name: str
    input: Optional[Any] = None
    output: Optional[Any] = None


class ChatResponse(BaseModel):
    session_id: str
    answer: str
    tool_events: List[ToolEvent] = Field(default_factory=list)


class HealthResponse(BaseModel):
    status: str
    app: str
