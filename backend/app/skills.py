from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional
from urllib.parse import urlparse
from urllib.request import Request, urlopen

from app.schemas import RemoteSkillInfo, SkillCreateRequest, SkillInfo, SkillUpdateRequest


DATA_DIR = Path(__file__).resolve().parents[1] / "data"
SKILLS_FILE = DATA_DIR / "skills.json"

# Lazy-imported registry - avoid circular imports
_registry = None


def _get_registry():
    """Get or create registry instance."""
    global _registry
    if _registry is None:
        from app.registry import Registry
        registry_file = DATA_DIR / "registry.json"
        _registry = Registry(registry_file)
    return _registry


_BUILT_IN_SKILLS = [
    SkillInfo(
        id="agent-architect",
        name="Agent 架构师",
        category="planning",
        summary="把需求拆成 Agent、工具、状态和接口边界。",
        instructions=(
            "先识别用户目标、可用工具、状态来源和失败路径；回答时优先给出可执行的架构切分。"
        ),
        enabled_by_default=True,
        is_builtin=True,
    ),
    SkillInfo(
        id="tool-designer",
        name="工具设计",
        category="tools",
        summary="把自然语言能力沉淀成清晰、可校验的工具接口。",
        instructions=(
            "当用户想扩展能力时，优先建议输入输出明确、可测试、低副作用的工具函数。"
        ),
        enabled_by_default=True,
        is_builtin=True,
    ),
    SkillInfo(
        id="frontend-reviewer",
        name="界面审查",
        category="ui",
        summary="从布局密度、状态反馈和响应式体验角度审查前端。",
        instructions=(
            "回答涉及界面时，关注信息层级、可扫描性、移动端适配和控件状态完整性。"
        ),
        is_builtin=True,
    ),
    SkillInfo(
        id="learning-coach",
        name="学习教练",
        category="learning",
        summary="把实现步骤转成适合复盘的学习路线。",
        instructions=(
            "回答时补充关键知识点、建议练习和下一步迭代方向，帮助用户形成学习闭环。"
        ),
        is_builtin=True,
    ),
]


def list_skills() -> List[SkillInfo]:
    return [*_BUILT_IN_SKILLS, *_read_custom_skills()]


def create_skill(request: SkillCreateRequest) -> SkillInfo:
    custom_skills = _read_custom_skills()
    skill_id = _normalize_skill_id(request.id or request.name)
    if not skill_id:
        raise ValueError("Skill id 不能为空。")
    if _find_skill(skill_id, custom_skills) or _find_skill(skill_id, _BUILT_IN_SKILLS):
        raise ValueError(f"Skill id 已存在：{skill_id}")

    skill = SkillInfo(
        id=skill_id,
        name=request.name,
        category=request.category,
        summary=request.summary,
        instructions=request.instructions,
        enabled_by_default=request.enabled_by_default,
        is_builtin=False,
    )
    custom_skills.append(skill)
    _write_custom_skills(custom_skills)
    return skill


def update_skill(skill_id: str, request: SkillUpdateRequest) -> SkillInfo:
    if _find_skill(skill_id, _BUILT_IN_SKILLS):
        raise PermissionError("内置 Skill 不能编辑。")

    custom_skills = _read_custom_skills()
    skill = _find_skill(skill_id, custom_skills)
    if skill is None:
        raise LookupError(f"Skill 不存在：{skill_id}")

    update_data = request.model_dump(exclude_unset=True)
    updated = skill.model_copy(update=update_data)
    custom_skills = [updated if item.id == skill_id else item for item in custom_skills]
    _write_custom_skills(custom_skills)
    return updated


def delete_skill(skill_id: str) -> None:
    if _find_skill(skill_id, _BUILT_IN_SKILLS):
        raise PermissionError("内置 Skill 不能删除。")

    custom_skills = _read_custom_skills()
    next_skills = [skill for skill in custom_skills if skill.id != skill_id]
    if len(next_skills) == len(custom_skills):
        raise LookupError(f"Skill 不存在：{skill_id}")
    _write_custom_skills(next_skills)


def search_remote_skills(query: str, index_urls: Iterable[str]) -> List[RemoteSkillInfo]:
    normalized_query = query.strip().lower()
    results: List[RemoteSkillInfo] = []
    seen: set[str] = set()

    # Convert to list to allow multiple iterations
    urls_list = list(index_urls)
    if not urls_list:
        # Try to get from registry
        registry = _get_registry()
        urls_list = registry.get_skill_source_urls()

    for index_url in urls_list:
        try:
            payload = _fetch_json(index_url)
            raw_skills = payload.get("skills", payload) if isinstance(payload, dict) else payload
            if not isinstance(raw_skills, list):
                continue

            for item in raw_skills:
                if not isinstance(item, dict):
                    continue
                remote_skill = _remote_skill_from_mapping(item, index_url)
                if remote_skill is None:
                    continue
                haystack = " ".join(
                    [
                        remote_skill.id,
                        remote_skill.name,
                        remote_skill.category,
                        remote_skill.summary,
                        remote_skill.instructions,
                    ]
                ).lower()
                if normalized_query and normalized_query not in haystack:
                    continue
                if remote_skill.id in seen:
                    continue
                seen.add(remote_skill.id)
                results.append(remote_skill)
                if len(results) >= 20:
                    return results
        except Exception:
            # Continue with next source on error
            continue

    return results


def import_skill_from_url(url: str) -> SkillInfo:
    content = _fetch_text(url)
    remote_skill = _remote_skill_from_content(content, url)
    if remote_skill is None:
        raise ValueError("无法从该 URL 解析 Skill。请使用 skill JSON 或 SKILL.md raw URL。")

    return create_skill(
        SkillCreateRequest(
            id=remote_skill.id,
            name=remote_skill.name,
            category=remote_skill.category,
            summary=remote_skill.summary,
            instructions=remote_skill.instructions,
            enabled_by_default=remote_skill.enabled_by_default,
        )
    )


def get_registry_status() -> dict:
    """Get registry status including enabled skills and sources."""
    registry = _get_registry()
    return {
        "enabled_skills": registry.get_enabled_skills(),
        "enabled_tools": registry.get_enabled_tools(),
        "skill_sources": [
            {
                "name": source.name,
                "url": source.url,
                "enabled": source.enabled,
                "description": source.description,
            }
            for source in registry.get_skill_sources()
        ],
    }


def add_skill_source(name: str, url: str, description: Optional[str] = None) -> None:
    """Add a new skill source to registry."""
    registry = _get_registry()
    registry.add_skill_source(name, url, enabled=True, description=description)


def remove_skill_source(name: str) -> None:
    """Remove a skill source from registry."""
    registry = _get_registry()
    registry.remove_skill_source(name)


def enable_skill_source(name: str) -> None:
    """Enable a skill source."""
    registry = _get_registry()
    registry.enable_skill_source(name)


def disable_skill_source(name: str) -> None:
    """Disable a skill source."""
    registry = _get_registry()
    registry.disable_skill_source(name)


def get_available_skill_sources() -> List[dict]:
    """Get all available skill sources."""
    registry = _get_registry()
    return [
        {
            "name": source.name,
            "url": source.url,
            "enabled": source.enabled,
            "description": source.description,
        }
        for source in registry.get_skill_sources()
    ]


def resolve_enabled_skills(enabled_skill_ids: Optional[Iterable[str]]) -> List[SkillInfo]:
    skills = list_skills()
    if enabled_skill_ids is None:
        return [skill for skill in skills if skill.enabled_by_default]

    selected = set(enabled_skill_ids)
    return [skill for skill in skills if skill.id in selected]


def format_skill_context(enabled_skill_ids: Optional[Iterable[str]]) -> str:
    skills = resolve_enabled_skills(enabled_skill_ids)
    if not skills:
        return ""

    lines = ["当前启用的 Skills："]
    for skill in skills:
        lines.append(f"- {skill.name}：{skill.instructions}")
    return "\n".join(lines)


def _read_custom_skills() -> List[SkillInfo]:
    if not SKILLS_FILE.exists():
        return []

    with SKILLS_FILE.open("r", encoding="utf-8") as file:
        raw_skills = json.load(file)

    return [SkillInfo(**{**item, "is_builtin": False}) for item in raw_skills]


def _write_custom_skills(skills: List[SkillInfo]) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    payload = [
        skill.model_dump(exclude={"is_builtin"})
        for skill in skills
        if not skill.is_builtin
    ]
    with SKILLS_FILE.open("w", encoding="utf-8") as file:
        json.dump(payload, file, ensure_ascii=False, indent=2)
        file.write("\n")


def _find_skill(skill_id: str, skills: Iterable[SkillInfo]) -> Optional[SkillInfo]:
    return next((skill for skill in skills if skill.id == skill_id), None)


def _normalize_skill_id(value: str) -> str:
    normalized = value.strip().lower()
    normalized = re.sub(r"[^a-z0-9_-]+", "-", normalized)
    normalized = re.sub(r"-{2,}", "-", normalized).strip("-_")
    return normalized[:64]


def _fetch_text(url: str) -> str:
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"}:
        raise ValueError("只支持 http 或 https URL。")
    request = Request(url, headers={"User-Agent": "agent-chat-skill-manager/0.1"})
    with urlopen(request, timeout=8) as response:
        content_type = response.headers.get("content-type", "")
        if "text" not in content_type and "json" not in content_type and content_type:
            raise ValueError("远程文件必须是文本、JSON 或 Markdown。")
        return response.read(512_000).decode("utf-8")


def _fetch_json(url: str) -> Any:
    text = _fetch_text(url)
    return json.loads(text)


def _remote_skill_from_content(content: str, source_url: str) -> Optional[RemoteSkillInfo]:
    stripped = content.lstrip()
    if stripped.startswith("{"):
        payload = json.loads(stripped)
        if isinstance(payload, dict):
            raw_skill = payload.get("skill", payload)
            if isinstance(raw_skill, dict):
                return _remote_skill_from_mapping(raw_skill, source_url)
        return None

    return _remote_skill_from_markdown(content, source_url)


def _remote_skill_from_mapping(
    item: Dict[str, Any],
    fallback_source_url: str,
) -> Optional[RemoteSkillInfo]:
    name = str(item.get("name") or item.get("title") or "").strip()
    instructions = str(item.get("instructions") or item.get("content") or "").strip()
    summary = str(item.get("summary") or item.get("description") or "").strip()
    source_url = str(item.get("source_url") or item.get("url") or fallback_source_url).strip()
    if not name or not instructions:
        return None

    return RemoteSkillInfo(
        id=_normalize_skill_id(str(item.get("id") or name)),
        name=name,
        category=str(item.get("category") or "remote").strip() or "remote",
        summary=summary or instructions[:160],
        instructions=instructions,
        source_url=source_url,
        enabled_by_default=bool(item.get("enabled_by_default", False)),
    )


def _remote_skill_from_markdown(content: str, source_url: str) -> Optional[RemoteSkillInfo]:
    frontmatter: Dict[str, str] = {}
    body = content.strip()
    if body.startswith("---"):
        parts = body.split("---", 2)
        if len(parts) == 3:
            frontmatter = _parse_simple_frontmatter(parts[1])
            body = parts[2].strip()

    heading_match = re.search(r"^#\s+(.+)$", body, flags=re.MULTILINE)
    name = frontmatter.get("name") or (heading_match.group(1).strip() if heading_match else "")
    if not name:
        path_name = Path(urlparse(source_url).path).stem
        name = path_name if path_name and path_name.lower() != "skill" else "Remote Skill"

    summary = frontmatter.get("description") or _first_markdown_paragraph(body)
    if not body:
        return None

    return RemoteSkillInfo(
        id=_normalize_skill_id(frontmatter.get("id") or name),
        name=name,
        category=frontmatter.get("category") or "remote",
        summary=summary[:240] if summary else "Imported remote skill.",
        instructions=body[:4000],
        source_url=source_url,
        enabled_by_default=False,
    )


def _parse_simple_frontmatter(raw: str) -> Dict[str, str]:
    values: Dict[str, str] = {}
    for line in raw.splitlines():
        if ":" not in line:
            continue
        key, value = line.split(":", 1)
        values[key.strip()] = value.strip().strip("\"'")
    return values


def _first_markdown_paragraph(content: str) -> str:
    for block in re.split(r"\n\s*\n", content):
        block = block.strip()
        if block and not block.startswith("#"):
            return re.sub(r"\s+", " ", block)
    return ""
