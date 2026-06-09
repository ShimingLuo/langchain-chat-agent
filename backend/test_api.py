#!/usr/bin/env python3
"""Registry API 测试脚本"""

import asyncio
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def print_section(title):
    print(f"\n{'='*60}")
    print(f"  {title}")
    print(f"{'='*60}\n")

def test_registry_endpoints():
    print_section("测试 Registry API 端点")
    
    # 1. 获取注册状态
    print("1️⃣  GET /api/registry - 获取注册状态")
    response = client.get("/api/registry")
    print(f"   状态码: {response.status_code}")
    if response.status_code == 200:
        data = response.json()
        print(f"   ✅ 成功获取注册状态")
        print(f"   启用的 Skills 数量: {len(data['enabled_skills'])}")
        print(f"   启用的 Tools 数量: {len(data['enabled_tools'])}")
        print(f"   Skill 源数量: {len(data['skill_sources'])}")
    else:
        print(f"   ❌ 错误: {response.text}")

    # 2. 获取所有 Skill 源
    print("\n2️⃣  GET /api/registry/sources - 获取所有 Skill 源")
    response = client.get("/api/registry/sources")
    print(f"   状态码: {response.status_code}")
    if response.status_code == 200:
        sources = response.json()
        print(f"   ✅ 成功获取 {len(sources)} 个源")
        for source in sources:
            status = "✅" if source['enabled'] else "❌"
            print(f"      {status} {source['name']}: {source['url']}")
    else:
        print(f"   ❌ 错误: {response.text}")

def test_tools_endpoints():
    print_section("测试 Tools API 端点")
    
    # 1. 获取所有 Tools
    print("1️⃣  GET /api/tools - 获取所有 Tools")
    response = client.get("/api/tools")
    print(f"   状态码: {response.status_code}")
    if response.status_code == 200:
        tools = response.json()
        print(f"   ✅ 成功获取 {len(tools)} 个工具")
        for tool in tools[:3]:  # 只显示前3个
            print(f"      - {tool['name']}: {tool['description'][:40]}...")
    else:
        print(f"   ❌ 错误: {response.text}")

    # 2. 获取所有可用的 Tool 名称
    print("\n2️⃣  GET /api/tools/available - 获取所有可用的 Tool 名称")
    response = client.get("/api/tools/available")
    print(f"   状态码: {response.status_code}")
    if response.status_code == 200:
        tools = response.json()
        print(f"   ✅ 成功获取: {tools}")
    else:
        print(f"   ❌ 错误: {response.text}")

    # 3. 获取启用的 Tools
    print("\n3️⃣  GET /api/tools/enabled - 获取启用的 Tools")
    response = client.get("/api/tools/enabled")
    print(f"   状态码: {response.status_code}")
    if response.status_code == 200:
        tools = response.json()
        print(f"   ✅ 成功获取启用的工具: {tools}")
    else:
        print(f"   ❌ 错误: {response.text}")

def test_skills_endpoints():
    print_section("测试 Skills API 端点")
    
    # 1. 获取所有 Skills
    print("1️⃣  GET /api/skills - 获取所有 Skills")
    response = client.get("/api/skills")
    print(f"   状态码: {response.status_code}")
    if response.status_code == 200:
        skills = response.json()
        print(f"   ✅ 成功获取 {len(skills)} 个 Skills")
        for skill in skills[:3]:  # 只显示前3个
            print(f"      - {skill['name']} ({skill['id']})")
    else:
        print(f"   ❌ 错误: {response.text}")

def test_health_endpoint():
    print_section("测试健康检查端点")
    
    print("GET /health - 健康检查")
    response = client.get("/health")
    print(f"   状态码: {response.status_code}")
    if response.status_code == 200:
        data = response.json()
        print(f"   ✅ 应用正常: {data['app']} (状态: {data['status']})")
    else:
        print(f"   ❌ 错误: {response.text}")

def main():
    print("\n" + "="*60)
    print("  Registry 系统 API 测试")
    print("="*60)
    
    # 测试健康检查
    test_health_endpoint()
    
    # 测试 Registry 端点
    test_registry_endpoints()
    
    # 测试 Tools 端点
    test_tools_endpoints()
    
    # 测试 Skills 端点
    test_skills_endpoints()
    
    print("\n" + "="*60)
    print("  ✨ 所有 API 测试完成！")
    print("="*60 + "\n")

if __name__ == "__main__":
    main()
