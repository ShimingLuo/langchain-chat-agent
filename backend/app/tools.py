from __future__ import annotations

import ast
import operator
from datetime import datetime
from typing import Dict
from zoneinfo import ZoneInfo

from langchain_core.tools import tool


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


TOOLS = [calculator, current_time, text_stats]
