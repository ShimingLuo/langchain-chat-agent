#!/usr/bin/env python3
"""Registry 系统演示脚本"""

from pathlib import Path
from app.registry import Registry
from app.skills import get_registry_status
from app.tools import get_enabled_tools, get_available_tools

def print_section(title):
    print(f"\n{'='*60}")
    print(f"  {title}")
    print(f"{'='*60}\n")

def main():
    # 初始化 Registry
    registry_file = Path("data/registry.json")
    registry = Registry(registry_file)

    print_section("1️⃣  当前注册状态")
    
    # 获取启用的 Skills
    enabled_skills = registry.get_enabled_skills()
    print(f"启用的 Skills ({len(enabled_skills)}): {enabled_skills}")
    
    # 获取启用的 Tools
    enabled_tools = registry.get_enabled_tools()
    print(f"启用的 Tools ({len(enabled_tools)}): {enabled_tools}")
    
    # 获取 Skill 源
    print(f"\nSkill 源配置:")
    sources = registry.get_skill_sources()
    for i, source in enumerate(sources, 1):
        status = "✅ 启用" if source.enabled else "❌ 禁用"
        print(f"  {i}. {source.name} [{status}]")
        print(f"     URL: {source.url}")
        if source.description:
            print(f"     描述: {source.description}")

    print_section("2️⃣  Skill 源管理")
    
    # 添加新的 Skill 源
    print("添加自定义 Skill 源...")
    registry.add_skill_source(
        name="demo-skills",
        url="https://example.com/demo-skills.json",
        description="Demo skill collection"
    )
    print("✅ 已添加 'demo-skills' 源")
    
    # 获取启用的源 URL
    enabled_urls = registry.get_skill_source_urls()
    print(f"\n启用的 Skill 源 URLs:")
    for url in enabled_urls:
        print(f"  - {url}")

    print_section("3️⃣  Tool 管理")
    
    # 获取所有可用的 Tools
    all_tools = get_available_tools()
    print(f"所有可用的 Tools: {all_tools}")
    
    # 当前启用的 Tools
    current_enabled = get_enabled_tools()
    print(f"当前启用的 Tools: {current_enabled}")
    
    # 禁用一个 Tool
    print("\n尝试禁用 'current_time'...")
    registry.disable_tool("current_time")
    print("✅ 已禁用")
    
    # 查看更新后的启用 Tools
    updated_enabled = registry.get_enabled_tools()
    print(f"更新后启用的 Tools: {updated_enabled}")
    
    # 重新启用
    print("\n重新启用 'current_time'...")
    registry.enable_tool("current_time")
    print("✅ 已启用")

    print_section("4️⃣  注册状态概览")
    
    status = registry.to_dict()
    print(f"版本: {status['version']}")
    print(f"时间戳: {status['timestamp']}")
    print(f"启用的 Skills 数量: {len(status['enabled_skills'])}")
    print(f"启用的 Tools 数量: {len(status['enabled_tools'])}")
    print(f"Skill 源数量: {len(status['skill_sources'])}")
    print(f"  - 启用: {len([s for s in status['skill_sources'] if s['enabled']])}")
    print(f"  - 禁用: {len([s for s in status['skill_sources'] if not s['enabled']])}")

    print_section("5️⃣  Skill 源启用/禁用")
    
    # 禁用 skillshub
    print("禁用 'skillshub' 源...")
    registry.disable_skill_source("skillshub")
    print("✅ 已禁用")
    
    # 查看启用的源
    enabled_sources = registry.get_enabled_skill_sources()
    print(f"\n目前启用的源: {[s.name for s in enabled_sources]}")
    
    # 重新启用
    print("\n启用 'skillshub' 源...")
    registry.enable_skill_source("skillshub")
    print("✅ 已启用")

    print_section("6️⃣  清理演示数据")
    
    # 删除演示添加的源
    print("删除 'demo-skills' 源...")
    registry.remove_skill_source("demo-skills")
    print("✅ 已删除")

    print_section("7️⃣  最终状态")
    
    # 显示最终状态
    final_sources = registry.get_skill_sources()
    print(f"最终 Skill 源数量: {len(final_sources)}")
    print(f"最终启用的 Tools: {registry.get_enabled_tools()}")
    print(f"最终启用的 Skills: {registry.get_enabled_skills()}")

    print("\n✨ 演示完成！Registry 系统工作正常。\n")

if __name__ == "__main__":
    main()
