from __future__ import annotations

import re
from functools import lru_cache
from typing import Dict, List, Optional, Tuple

from langchain_core.messages import AIMessage, HumanMessage, ToolMessage
from langchain_openai import ChatOpenAI
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.prebuilt import create_react_agent

from app.schemas import ToolEvent
from app.skills import format_skill_context, resolve_enabled_skills
from app.settings import get_settings
from app.tools import TOOLS, calculator, current_time, text_stats


SYSTEM_PROMPT = """你是一个学习型 AI Agent 聊天应用里的助手。
你需要用中文回答用户问题。遇到计算、时间、文本统计等任务时，优先调用工具。
如果用户启用了 Skills，要把这些 Skill 当作本轮回答的工作方式。
回答要清晰、简洁，并在必要时说明你调用了什么工具。"""


class AgentService:
    def __init__(self) -> None:
        self._demo_memory: Dict[str, float] = {}
        self._agent = None
        self._init_agent()

    def _init_agent(self, runtime_settings: Optional[Dict] = None) -> None:
        """初始化或重新初始化 agent"""
        if runtime_settings:
            # 使用运行时配置
            api_key = runtime_settings.get("api_key", "")
            api_base = runtime_settings.get("api_base", "")
            model = runtime_settings.get("model", "gpt-4")
        else:
            # 使用环境变量配置
            settings = get_settings()
            api_key = settings.openai_api_key or ""
            api_base = settings.openai_api_base or ""
            model = settings.openai_model

        if not api_key:
            self._agent = None
            return

        model_kwargs = {
            "model": model or "gpt-4",
            "api_key": api_key,
            "temperature": 0.2,
        }
        
        if api_base:
            # 清理 base_url
            api_base = api_base.strip().strip("`'\"")
            if not api_base.endswith("/v1"):
                api_base = f"{api_base.rstrip('/')}/v1"
            model_kwargs["base_url"] = api_base

        model_instance = ChatOpenAI(**model_kwargs)
        self._agent = create_react_agent(
            model=model_instance,
            tools=TOOLS,
            prompt=SYSTEM_PROMPT,
            checkpointer=InMemorySaver(),
        )

    async def chat(
        self,
        session_id: str,
        message: str,
        enabled_skill_ids: Optional[List[str]] = None,
        runtime_settings: Optional[Dict] = None,
    ) -> Tuple[str, List[ToolEvent]]:
        # 如果有运行时配置，使用它来初始化 agent
        if runtime_settings:
            self._init_agent(runtime_settings)
        
        if self._agent is None:
            return self._demo_chat(session_id, message, enabled_skill_ids)

        config = {"configurable": {"thread_id": session_id}}
        prompt_message = _message_with_skill_context(message, enabled_skill_ids)
        result = await self._agent.ainvoke(
            {"messages": [{"role": "user", "content": prompt_message}]},
            config=config,
        )
        messages = result["messages"]
        answer = _extract_answer(messages)
        tool_events = _extract_latest_tool_events(messages)
        return answer, tool_events

    def _demo_chat(
        self,
        session_id: str,
        message: str,
        enabled_skill_ids: Optional[List[str]] = None,
    ) -> Tuple[str, List[ToolEvent]]:
        skill_prefix = _demo_skill_prefix(enabled_skill_ids)
        time_zone = _extract_timezone(message)
        if "几点" in message or "时间" in message:
            output = current_time.invoke({"timezone": time_zone})
            return (
                skill_prefix
                + "当前是本地演示模式，因为还没有配置 OPENAI_API_KEY。我调用了 current_time 工具，结果是："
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
                skill_prefix
                + "当前是本地演示模式，因为还没有配置 OPENAI_API_KEY。我调用了 calculator 工具，结果是："
                + str(output),
                [ToolEvent(name="calculator", input={"expression": expression}, output=output)],
            )

        if "统计" in message:
            output = text_stats.invoke({"text": message})
            return (
                skill_prefix
                + "当前是本地演示模式，因为还没有配置 OPENAI_API_KEY。我调用了 text_stats 工具，结果如下。",
                [ToolEvent(name="text_stats", input={"text": message}, output=output)],
            )

        return (
            skill_prefix
            + (
            "后端已经跑起来了。现在没有配置 OPENAI_API_KEY，所以这里只能演示本地工具调用；"
            "配置 key 后会切换成真正的 LangChain/LangGraph Agent。"
            ),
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


def _message_with_skill_context(message: str, enabled_skill_ids: Optional[List[str]]) -> str:
    skill_context = format_skill_context(enabled_skill_ids)
    if not skill_context:
        return message
    return f"{skill_context}\n\n用户原始消息：\n{message}"


def _demo_skill_prefix(enabled_skill_ids: Optional[List[str]]) -> str:
    enabled_skills = resolve_enabled_skills(enabled_skill_ids)
    if not enabled_skills:
        return ""
    skill_names = "、".join(skill.name for skill in enabled_skills)
    return f"已启用 Skills：{skill_names}。\n"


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
