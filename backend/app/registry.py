"""Registry system for managing enabled skills, tools, and their sources."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class SkillSource(BaseModel):
    """Configuration for a skill source/index."""

    name: str = Field(description="Source identifier")
    url: str = Field(description="URL to the skill index")
    enabled: bool = Field(default=True, description="Whether this source is active")
    description: Optional[str] = Field(default=None, description="Human-readable description")


class RegistryConfig(BaseModel):
    """Registry configuration schema."""

    version: str = Field(default="1.0", description="Registry schema version")
    timestamp: str = Field(description="Last update timestamp")
    enabled_skills: List[str] = Field(default_factory=list, description="List of enabled skill IDs")
    enabled_tools: List[str] = Field(default_factory=list, description="List of enabled tool names")
    skill_sources: List[SkillSource] = Field(
        default_factory=list,
        description="Configured skill index sources",
    )
    custom_tool_paths: List[str] = Field(
        default_factory=list,
        description="Paths to custom tool modules",
    )


class Registry:
    """Manages the registration of skills, tools, and their sources."""

    def __init__(self, registry_file: Path):
        """Initialize registry from file.
        
        Args:
            registry_file: Path to registry.json
        """
        self.registry_file = registry_file
        self._config = self._load_config()

    def _load_config(self) -> RegistryConfig:
        """Load registry configuration from file."""
        if not self.registry_file.exists():
            return RegistryConfig(timestamp=self._get_timestamp())

        try:
            with self.registry_file.open("r", encoding="utf-8") as f:
                data = json.load(f)
            # Parse SkillSource objects
            skill_sources = [
                SkillSource(**source) if isinstance(source, dict) else source
                for source in data.get("skill_sources", [])
            ]
            data["skill_sources"] = skill_sources
            return RegistryConfig(**data)
        except (json.JSONDecodeError, ValueError) as e:
            raise ValueError(f"Failed to load registry: {e}") from e

    def _save_config(self) -> None:
        """Save registry configuration to file."""
        self._config.timestamp = self._get_timestamp()
        self.registry_file.parent.mkdir(parents=True, exist_ok=True)

        with self.registry_file.open("w", encoding="utf-8") as f:
            config_dict = self._config.model_dump()
            # Convert SkillSource to dict for JSON serialization
            config_dict["skill_sources"] = [
                source.model_dump() if hasattr(source, "model_dump") else source
                for source in config_dict.get("skill_sources", [])
            ]
            json.dump(config_dict, f, indent=2, ensure_ascii=False)

    @staticmethod
    def _get_timestamp() -> str:
        """Get current ISO 8601 timestamp."""
        return datetime.now(timezone.utc).isoformat(timespec="seconds")

    def get_enabled_skills(self) -> List[str]:
        """Get list of enabled skill IDs."""
        return self._config.enabled_skills.copy()

    def get_enabled_tools(self) -> List[str]:
        """Get list of enabled tool names."""
        return self._config.enabled_tools.copy()

    def get_skill_sources(self) -> List[SkillSource]:
        """Get all configured skill sources."""
        return self._config.skill_sources.copy()

    def get_enabled_skill_sources(self) -> List[SkillSource]:
        """Get only enabled skill sources."""
        return [source for source in self._config.skill_sources if source.enabled]

    def get_skill_source_urls(self) -> List[str]:
        """Get URLs of enabled skill sources."""
        return [source.url for source in self.get_enabled_skill_sources()]

    def get_custom_tool_paths(self) -> List[str]:
        """Get custom tool module paths."""
        return self._config.custom_tool_paths.copy()

    def enable_skill(self, skill_id: str) -> None:
        """Enable a skill by ID."""
        if skill_id not in self._config.enabled_skills:
            self._config.enabled_skills.append(skill_id)
            self._save_config()

    def disable_skill(self, skill_id: str) -> None:
        """Disable a skill by ID."""
        if skill_id in self._config.enabled_skills:
            self._config.enabled_skills.remove(skill_id)
            self._save_config()

    def enable_tool(self, tool_name: str) -> None:
        """Enable a tool by name."""
        if tool_name not in self._config.enabled_tools:
            self._config.enabled_tools.append(tool_name)
            self._save_config()

    def disable_tool(self, tool_name: str) -> None:
        """Disable a tool by name."""
        if tool_name in self._config.enabled_tools:
            self._config.enabled_tools.remove(tool_name)
            self._save_config()

    def add_skill_source(
        self,
        name: str,
        url: str,
        enabled: bool = True,
        description: Optional[str] = None,
    ) -> None:
        """Add or update a skill source."""
        existing = next((s for s in self._config.skill_sources if s.name == name), None)
        if existing:
            existing.url = url
            existing.enabled = enabled
            if description is not None:
                existing.description = description
        else:
            self._config.skill_sources.append(
                SkillSource(name=name, url=url, enabled=enabled, description=description)
            )
        self._save_config()

    def remove_skill_source(self, name: str) -> None:
        """Remove a skill source by name."""
        self._config.skill_sources = [s for s in self._config.skill_sources if s.name != name]
        self._save_config()

    def enable_skill_source(self, name: str) -> None:
        """Enable a skill source by name."""
        source = next((s for s in self._config.skill_sources if s.name == name), None)
        if source:
            source.enabled = True
            self._save_config()

    def disable_skill_source(self, name: str) -> None:
        """Disable a skill source by name."""
        source = next((s for s in self._config.skill_sources if s.name == name), None)
        if source:
            source.enabled = False
            self._save_config()

    def add_custom_tool_path(self, path: str) -> None:
        """Add a custom tool module path."""
        if path not in self._config.custom_tool_paths:
            self._config.custom_tool_paths.append(path)
            self._save_config()

    def remove_custom_tool_path(self, path: str) -> None:
        """Remove a custom tool module path."""
        if path in self._config.custom_tool_paths:
            self._config.custom_tool_paths.remove(path)
            self._save_config()

    def to_dict(self) -> Dict[str, Any]:
        """Convert registry to dictionary for API responses."""
        return {
            "version": self._config.version,
            "timestamp": self._config.timestamp,
            "enabled_skills": self.get_enabled_skills(),
            "enabled_tools": self.get_enabled_tools(),
            "skill_sources": [source.model_dump() for source in self.get_skill_sources()],
            "custom_tool_paths": self.get_custom_tool_paths(),
        }
