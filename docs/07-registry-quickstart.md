# 注册系统快速开始指南

## 概览

注册系统是一个集中配置和管理层，用于：
- ✅ 管理启用/禁用的 Skills 和 Tools
- ✅ 配置自定义 Skill 检索源（默认支持 skillshub）
- ✅ 记录当前使用的 Skills 和 Tools 标识
- ✅ 支持动态添加/移除 Skill 源

## 快速开始

### 1. 查看当前注册状态

```bash
# 获取所有启用的 Skills、Tools 和 Skill 源
curl http://localhost:8000/api/registry
```

Response:
```json
{
  "enabled_skills": ["agent-architect", "tool-designer", "frontend-reviewer", "learning-coach"],
  "enabled_tools": ["calculator", "current_time", "text_stats"],
  "skill_sources": [
    {
      "name": "skillshub",
      "url": "https://api.skillshub.dev/skills.json",
      "enabled": true,
      "description": "官方 Skills Hub"
    }
  ]
}
```

### 2. 搜索 Skills

#### 使用所有启用的源进行搜索
```bash
curl "http://localhost:8000/api/skills/remote/search?query=design"
```

搜索流程：
1. 系统自动从 Registry 获取启用的源
2. 逐一查询每个源
3. 合并去重结果
4. 返回前 20 条

### 3. 管理 Skill 源

#### 添加新的自定义源
```bash
curl -X POST http://localhost:8000/api/registry/sources \
  -H "Content-Type: application/json" \
  -d '{
    "name": "my-custom-hub",
    "url": "https://example.com/my-skills.json",
    "description": "我的自定义 Skill 库"
  }'
```

#### 查看所有源
```bash
curl http://localhost:8000/api/registry/sources
```

#### 禁用某个源
```bash
curl -X POST http://localhost:8000/api/registry/sources/skillshub/disable
```

#### 启用某个源
```bash
curl -X POST http://localhost:8000/api/registry/sources/skillshub/enable
```

#### 删除某个源
```bash
curl -X DELETE http://localhost:8000/api/registry/sources/my-custom-hub
```

### 4. 管理 Tools

#### 查看所有可用 Tools
```bash
curl http://localhost:8000/api/tools/available
```

Response:
```json
["calculator", "current_time", "text_stats"]
```

#### 查看启用的 Tools
```bash
curl http://localhost:8000/api/tools/enabled
```

#### 启用 Tool
```bash
curl -X POST http://localhost:8000/api/tools/calculator/enable
```

#### 禁用 Tool
```bash
curl -X POST http://localhost:8000/api/tools/current_time/disable
```

## 配置文件

### 位置
```
backend/data/registry.json
```

### 结构
```json
{
  "version": "1.0",
  "timestamp": "2026-06-09T12:00:00Z",
  "enabled_skills": ["skill-id-1", "skill-id-2"],
  "enabled_tools": ["tool-name-1", "tool-name-2"],
  "skill_sources": [
    {
      "name": "source-name",
      "url": "https://example.com/skills.json",
      "enabled": true,
      "description": "Source description"
    }
  ],
  "custom_tool_paths": ["tools/custom_tool.py"]
}
```

### 手动编辑
你也可以直接编辑 `registry.json`：
```json
{
  "version": "1.0",
  "timestamp": "2026-06-09T12:00:00Z",
  "enabled_skills": [
    "agent-architect",
    "tool-designer"
  ],
  "enabled_tools": [
    "calculator",
    "text_stats"
  ],
  "skill_sources": [
    {
      "name": "skillshub",
      "url": "https://api.skillshub.dev/skills.json",
      "enabled": true,
      "description": "官方 Skills Hub"
    },
    {
      "name": "custom-skills",
      "url": "https://mycompany.com/skills.json",
      "enabled": true,
      "description": "公司内部 Skill 库"
    }
  ],
  "custom_tool_paths": []
}
```

## Python 代码示例

### 初始化和查询
```python
from pathlib import Path
from app.registry import Registry

# 初始化
registry = Registry(Path("backend/data/registry.json"))

# 获取启用的 Skills
skills = registry.get_enabled_skills()
print(f"启用的 Skills: {skills}")

# 获取启用的 Tools
tools = registry.get_enabled_tools()
print(f"启用的 Tools: {tools}")

# 获取启用的 Skill 源 URL
urls = registry.get_skill_source_urls()
print(f"Skill 源 URLs: {urls}")
```

### 管理 Skills
```python
# 启用 Skill
registry.enable_skill("learning-coach")

# 禁用 Skill
registry.disable_skill("frontend-reviewer")
```

### 管理 Tools
```python
# 启用 Tool
registry.enable_tool("calculator")

# 禁用 Tool
registry.disable_tool("current_time")
```

### 管理 Skill 源
```python
# 添加新源
registry.add_skill_source(
    name="corporate-skills",
    url="https://skills.company.com/index.json",
    description="Corporate skill library"
)

# 禁用源
registry.disable_skill_source("skillshub")

# 启用源
registry.enable_skill_source("skillshub")

# 删除源
registry.remove_skill_source("corporate-skills")

# 获取所有源
sources = registry.get_skill_sources()
for source in sources:
    print(f"{source.name}: {source.url} (enabled: {source.enabled})")
```

### 获取注册状态
```python
status = registry.to_dict()
print(status)
```

## 常见用例

### 用例 1: 添加企业内部 Skill 库

1. 确保企业 Skill 库提供 JSON 格式的索引
2. 添加到 Registry:
```bash
curl -X POST http://localhost:8000/api/registry/sources \
  -H "Content-Type: application/json" \
  -d '{
    "name": "company-skills",
    "url": "https://skills.mycompany.com/index.json",
    "description": "Company internal skills"
  }'
```

3. 搜索时自动包含此源:
```bash
curl "http://localhost:8000/api/skills/remote/search?query=automation"
```

### 用例 2: 只启用特定的 Skills

1. 获取当前配置
2. 编辑 `registry.json` 的 `enabled_skills` 字段
3. 重启应用

或使用 Python:
```python
registry.disable_skill("frontend-reviewer")
registry.disable_skill("learning-coach")
```

### 用例 3: 临时禁用某个 Skill 源

```bash
curl -X POST http://localhost:8000/api/registry/sources/skillshub/disable
```

### 用例 4: 只使用特定的 Tools

1. 编辑 `registry.json`:
```json
{
  "enabled_tools": ["calculator"]
}
```

2. 重启应用

## 数据格式

### Skill 源 JSON 格式

你的 Skill 源应该返回以下格式：

```json
{
  "skills": [
    {
      "id": "my-skill-1",
      "name": "My Skill",
      "category": "productivity",
      "summary": "Short description of the skill",
      "instructions": "Detailed instructions on how to use this skill",
      "source_url": "https://example.com/my-skill",
      "enabled_by_default": false
    }
  ]
}
```

或简化格式（数组直接包含 Skills）：

```json
[
  {
    "id": "skill-1",
    "name": "Skill Name",
    "category": "category",
    "summary": "Description",
    "instructions": "How to use"
  }
]
```

## 故障排除

### 问题 1: Skill 源返回 502 错误

- 检查源 URL 是否可访问
- 验证 URL 返回有效的 JSON
- 查看服务器日志获取详细错误信息

### 问题 2: 搜索结果为空

- 确认至少一个 Skill 源已启用
- 检查搜索查询是否匹配 Skill 的任何字段（id, name, category, summary, instructions）
- 验证 Skill 源数据格式

### 问题 3: Tool 启用/禁用不生效

- 确认 API 返回成功状态
- 检查 `registry.json` 是否已更新
- 确保应用有文件系统的写入权限

## 参考资源

- [完整注册系统文档](./06-registry-system.md)
- [API 文档](#)
- [配置管理指南](#)
