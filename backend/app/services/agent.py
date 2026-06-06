from __future__ import annotations

import re
from functools import lru_cache
from typing import Dict, List, Optional, Tuple

from langchain_core.messages import AIMessage, HumanMessage, ToolMessage
from langchain_openai import ChatOpenAI
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.prebuilt import create_react_agent

from app.schemas import ToolEvent
from app.settings import get_settings
from app.tools import TOOLS, calculator, current_time, text_stats


SYSTEM_PROMPT = """你是一个学习型 AI Agent 聊天应用里的助手。
你需要用中文回答用户问题。遇到计算、时间、文本统计等任务时，优先调用工具。
回答要清晰、简洁，并在必要时说明你调用了什么工具。"""


class AgentService:
    def __init__(self) -> None:
        settings = get_settings()
        self._demo_memory: Dict[str, float] = {}
        self._agent = None
        if not settings.openai_api_key:
            return

        model = ChatOpenAI(
            model=settings.openai_model,
            api_key=settings.openai_api_key,
            temperature=0.2,
        )
        self._agent = create_react_agent(
            model=model,
            tools=TOOLS,
            prompt=SYSTEM_PROMPT,
            checkpointer=InMemorySaver(),
        )

    async def chat(self, session_id: str, message: str) -> Tuple[str, List[ToolEvent]]:
        if self._agent is None:
            return self._demo_chat(session_id, message)

        config = {"configurable": {"thread_id": session_id}}
        result = await self._agent.ainvoke(
            {"messages": [{"role": "user", "content": message}]},
            config=config,
        )
        messages = result["messages"]
        answer = _extract_answer(messages)
        tool_events = _extract_latest_tool_events(messages)
        return answer, tool_events

    def _demo_chat(self, session_id: str, message: str) -> Tuple[str, List[ToolEvent]]:
        time_zone = _extract_timezone(message)
        if "几点" in message or "时间" in message:
            output = current_time.invoke({"timezone": time_zone})
            return (
                "当前是本地演示模式，因为还没有配置 OPENAI_API_KEY。我调用了 current_time 工具，结果是："
                + str(output),
                [ToolEvent(name="current_time", input={"timezone": time_zone}, output=output)],
            )

        expression = _extract_expression(message, self._demo_memory.get(session_id))
        if expression:
            output = calculator.invoke({"expression": expression})
            last_number = _parse_number(str(output))
            if last_number is not None:
                self._demo_memory[session_id] = last_number
            return (
                "当前是本地演示模式，因为还没有配置 OPENAI_API_KEY。我调用了 calculator 工具，结果是："
                + str(output),
                [ToolEvent(name="calculator", input={"expression": expression}, output=output)],
            )

        if "统计" in message:
            output = text_stats.invoke({"text": message})
            return (
                "当前是本地演示模式，因为还没有配置 OPENAI_API_KEY。我调用了 text_stats 工具，结果如下。",
                [ToolEvent(name="text_stats", input={"text": message}, output=output)],
            )

        return (
            "后端已经跑起来了。现在没有配置 OPENAI_API_KEY，所以这里只能演示本地工具调用；"
            "配置 key 后会切换成真正的 LangChain/LangGraph Agent。",
            [],
        )


def _extract_timezone(message: str) -> str:
    if "纽约" in message or "New York" in message:
        return "America/New_York"
    if "伦敦" in message or "London" in message:
        return "Europe/London"
    return "Asia/Shanghai"


def _extract_expression(message: str, previous_result: Optional[float]) -> Optional[str]:
    if previous_result is not None and "刚才" in message:
        match = re.search(r"(加|减|乘以|除以|\+|-|\*|/)\s*(-?\d+(?:\.\d+)?)", message)
        if match:
            operator_text, value = match.groups()
            operator_symbol = {
                "加": "+",
                "减": "-",
                "乘以": "*",
                "除以": "/",
            }.get(operator_text, operator_text)
            return "{0} {1} {2}".format(previous_result, operator_symbol, value)

    candidates = re.findall(r"[-+*/().\d\s]{3,}", message)
    for candidate in candidates:
        normalized = candidate.strip()
        if any(operator_symbol in normalized for operator_symbol in ["+", "-", "*", "/"]):
            return normalized
    return None


def _parse_number(value: str) -> Optional[float]:
    try:
        return float(value)
    except ValueError:
        return None


def _extract_answer(messages: List[object]) -> str:
    for message in reversed(messages):
        if isinstance(message, AIMessage) and message.content:
            return str(message.content)
    return ""


def _extract_latest_tool_events(messages: List[object]) -> List[ToolEvent]:
    last_human_index = 0
    for index, message in enumerate(messages):
        if isinstance(message, HumanMessage):
            last_human_index = index

    events_by_id: Dict[str, ToolEvent] = {}
    ordered_events: List[ToolEvent] = []

    for message in messages[last_human_index + 1 :]:
        if isinstance(message, AIMessage):
            for tool_call in message.tool_calls:
                event = ToolEvent(
                    name=tool_call.get("name", "unknown_tool"),
                    input=tool_call.get("args"),
                )
                call_id = tool_call.get("id")
                if call_id:
                    events_by_id[call_id] = event
                ordered_events.append(event)

        if isinstance(message, ToolMessage):
            event = events_by_id.get(message.tool_call_id)
            if event:
                event.output = message.content
            else:
                ordered_events.append(
                    ToolEvent(name=message.name or "unknown_tool", output=message.content)
                )

    return ordered_events


@lru_cache
def get_agent_service() -> AgentService:
    return AgentService()
