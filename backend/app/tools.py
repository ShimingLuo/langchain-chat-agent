from __future__ import annotations

import ast
import operator
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional
from zoneinfo import ZoneInfo

from langchain_core.tools import tool

from app.schemas import ToolInfo


# Lazy-imported registry - avoid circular imports
_registry = None


def _get_registry():
    """Get or create registry instance."""
    global _registry
    if _registry is None:
        from app.registry import Registry
        data_dir = Path(__file__).resolve().parents[1] / "data"
        registry_file = data_dir / "registry.json"
        _registry = Registry(registry_file)
    return _registry


_ALLOWED_OPERATORS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.Pow: operator.pow,
    ast.USub: operator.neg,
}


def _eval_arithmetic(node: ast.AST) -> float:
    if isinstance(node, ast.Expression):
        return _eval_arithmetic(node.body)
    if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
        return float(node.value)
    if isinstance(node, ast.BinOp) and type(node.op) in _ALLOWED_OPERATORS:
        left = _eval_arithmetic(node.left)
        right = _eval_arithmetic(node.right)
        return _ALLOWED_OPERATORS[type(node.op)](left, right)
    if isinstance(node, ast.UnaryOp) and type(node.op) in _ALLOWED_OPERATORS:
        return _ALLOWED_OPERATORS[type(node.op)](_eval_arithmetic(node.operand))
    raise ValueError("只支持数字和 + - * / ** 运算。")


@tool
def calculator(expression: str) -> str:
    """计算一个简单的数学表达式，例如: 12 * (3 + 4)。"""
    tree = ast.parse(expression, mode="eval")
    result = _eval_arithmetic(tree)
    if result.is_integer():
        return str(int(result))
    return str(result)


@tool
def current_time(timezone: str = "Asia/Shanghai") -> str:
    """查询指定 IANA 时区的当前时间，例如 Asia/Shanghai 或 America/New_York。"""
    try:
        now = datetime.now(ZoneInfo(timezone))
    except Exception as exc:
        raise ValueError("请输入合法的 IANA 时区，例如 Asia/Shanghai。") from exc
    return now.isoformat(timespec="seconds")


@tool
def text_stats(text: str) -> Dict[str, int]:
    """统计文本长度、单词数和非空行数。"""
    lines = [line for line in text.splitlines() if line.strip()]
    return {
        "characters": len(text),
        "words": len(text.split()),
        "non_empty_lines": len(lines),
    }


# Built-in tools registry
BUILT_IN_TOOLS = {
    "calculator": calculator,
    "current_time": current_time,
    "text_stats": text_stats,
}

# All available tools
TOOLS = [calculator, current_time, text_stats]


def list_tool_info(enabled_only: bool = False) -> List[ToolInfo]:
    """List available tools.
    
    Args:
        enabled_only: If True, only list tools that are enabled in registry
    """
    registry = _get_registry()
    enabled_tools = registry.get_enabled_tools() if enabled_only else None

    catalog: List[ToolInfo] = []
    for tool_item in TOOLS:
        # Skip if filtering by enabled and tool is not in the list
        if enabled_only and tool_item.name not in enabled_tools:
            continue

        args_schema: Dict[str, Any] = {}
        schema_model = getattr(tool_item, "args_schema", None)
        if schema_model is not None:
            if hasattr(schema_model, "model_json_schema"):
                args_schema = schema_model.model_json_schema()
            elif hasattr(schema_model, "schema"):
                args_schema = schema_model.schema()

        catalog.append(
            ToolInfo(
                name=tool_item.name,
                description=tool_item.description or "",
                args_schema=args_schema,
            )
        )
    return catalog


def get_tool(name: str) -> Optional[Any]:
    """Get a tool by name."""
    return BUILT_IN_TOOLS.get(name)


def enable_tool(name: str) -> None:
    """Enable a tool in registry."""
    registry = _get_registry()
    registry.enable_tool(name)


def disable_tool(name: str) -> None:
    """Disable a tool in registry."""
    registry = _get_registry()
    registry.disable_tool(name)


def get_enabled_tools() -> List[str]:
    """Get list of enabled tool names."""
    registry = _get_registry()
    return registry.get_enabled_tools()


def get_available_tools() -> List[str]:
    """Get list of all available tool names."""
    return list(BUILT_IN_TOOLS.keys())

