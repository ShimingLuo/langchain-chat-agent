# 注册系统架构文档

## 概述

注册系统 (Registry System) 是一个统一的配置管理层，用于集中管理 Skills 和 Tools 的启用状态、检索源和自定义配置。

## 系统架构

### 核心组件

```
Registry System
├── registry.json (配置文件)
├── app/registry.py (注册机类)
├── app/skills.py (Skills 管理 + 注册机集成)
├── app/tools.py (Tools 管理 + 注册机集成)
└── API 端点 (main.py)
```

### 数据流

```
┌─────────────┐
│  registry   │
│   .json     │
└─────────────┘
      ↓
┌─────────────────────┐
│  Registry 类        │
│ (读写/持久化)        │
└─────────────────────┘
      ↓
┌────────────────────────────┐
│ Skills/Tools 模块          │
│ (业务逻辑)                  │
└────────────────────────────┘
      ↓
┌────────────────────────────┐
│ FastAPI 端点               │
│ (用户 API)                  │
└────────────────────────────┘
```

## Registry 配置文件

### 文件位置
- `backend/data/registry.json`

### 配置结构

```json
{
  "version": "1.0",
  "timestamp": "2026-06-09T12:00:00Z",
  "enabled_skills": [
    "agent-architect",
    "tool-designer",
    "frontend-reviewer",
    "learning-coach"
  ],
  "enabled_tools": [
    "calculator",
    "current_time",
    "text_stats"
  ],
  "skill_sources": [
    {
      "name": "skillshub",
      "url": "https://api.skillshub.dev/skills.json",
      "enabled": true,
      "description": "官方 Skills Hub"
    }
  ],
  "custom_tool_paths": [
    "tools/calculator.py",
    "tools/current_time.py",
    "tools/text_stats.py"
  ]
}
```

### 字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| version | string | 配置文件版本 |
| timestamp | string | 最后更新时间 (ISO 8601) |
| enabled_skills | string[] | 启用的 Skill ID 列表 |
| enabled_tools | string[] | 启用的 Tool 名称列表 |
| skill_sources | object[] | 配置的 Skill 检索源 |
| custom_tool_paths | string[] | 自定义工具模块路径 |

## 核心类

### Registry 类 (`app/registry.py`)

主要职责：
- 加载和保存注册配置
- 管理启用/禁用的 Skills 和 Tools
- 管理 Skill 检索源
- 提供查询和更新接口

#### 主要方法

```python
# 查询方法
get_enabled_skills() -> List[str]
get_enabled_tools() -> List[str]
get_skill_sources() -> List[SkillSource]
get_enabled_skill_sources() -> List[SkillSource]
get_skill_source_urls() -> List[str]
get_custom_tool_paths() -> List[str]

# 更新方法
enable_skill(skill_id: str) -> None
disable_skill(skill_id: str) -> None
enable_tool(tool_name: str) -> None
disable_tool(tool_name: str) -> None

# Skill 源管理
add_skill_source(name, url, enabled=True, description=None) -> None
remove_skill_source(name: str) -> None
enable_skill_source(name: str) -> None
disable_skill_source(name: str) -> None

# 自定义工具路径管理
add_custom_tool_path(path: str) -> None
remove_custom_tool_path(path: str) -> None

# 序列化
to_dict() -> Dict[str, Any]
```

## API 端点

### Registry 管理端点

#### 1. 获取注册状态
```
GET /api/registry
Response: RegistryStatusResponse
```
获取当前启用的 Skills、Tools 和 Skill 源配置。

#### 2. 获取所有 Skill 源
```
GET /api/registry/sources
Response: List[SkillSourceInfo]
```

#### 3. 添加 Skill 源
```
POST /api/registry/sources
Request: SkillSourceCreateRequest
Response: {status: "created", name: string}
```

#### 4. 删除 Skill 源
```
DELETE /api/registry/sources/{source_name}
Response: {ok: boolean}
```

#### 5. 启用 Skill 源
```
POST /api/registry/sources/{source_name}/enable
Response: {status: "enabled", name: string}
```

#### 6. 禁用 Skill 源
```
POST /api/registry/sources/{source_name}/disable
Response: {status: "disabled", name: string}
```

### Tools 管理端点

#### 1. 获取所有 Tools
```
GET /api/tools
Response: List[ToolInfo]
```

#### 2. 获取所有可用的 Tool 名称
```
GET /api/tools/available
Response: List[string]
```

#### 3. 获取启用的 Tool 列表
```
GET /api/tools/enabled
Response: List[string]
```

#### 4. 启用 Tool
```
POST /api/tools/{tool_name}/enable
Response: {status: "enabled", name: string}
```

#### 5. 禁用 Tool
```
POST /api/tools/{tool_name}/disable
Response: {status: "disabled", name: string}
```

### Skills 搜索端点（增强）

#### 使用注册源的搜索
```
GET /api/skills/remote/search?query=xxx
```
- 如果未提供 `index_urls`，自动使用 Registry 中启用的源
- 支持多源搜索和去重

## Skills 搜索功能

### 自定义检索源支持

#### 默认源
```
https://api.skillshub.dev/skills.json
```

#### 添加自定义源
```bash
curl -X POST http://localhost:8000/api/registry/sources \
  -H "Content-Type: application/json" \
  -d '{
    "name": "my-custom-skills",
    "url": "https://example.com/skills/index.json",
    "description": "My custom skill collection"
  }'
```

#### 源配置格式
每个源应该提供一个 JSON 文件，包含 `skills` 数组：
```json
{
  "skills": [
    {
      "id": "skill-1",
      "name": "Skill Name",
      "category": "category",
      "summary": "Short description",
      "instructions": "Detailed instructions...",
      "source_url": "optional_url"
    }
  ]
}
```

### 搜索工作流程

1. 用户调用搜索端点
2. 系统从 Registry 获取启用的源
3. 逐一查询每个源
4. 合并结果并去重
5. 返回前 20 条结果

## 工具和 Skills 加载流程

### Skills 加载
1. 加载内置 Skills (在代码中定义)
2. 从 `data/skills.json` 加载自定义 Skills
3. 根据 Registry 过滤启用的 Skills

### Tools 加载
1. 注册内置 Tools (在代码中定义)
2. 从 Registry 获取启用的 Tool 列表
3. 返回过滤后的 Tools

## 使用示例

### Python API

#### 初始化 Registry
```python
from pathlib import Path
from app.registry import Registry

registry_file = Path("backend/data/registry.json")
registry = Registry(registry_file)
```

#### 查询启用的 Skills
```python
enabled_skills = registry.get_enabled_skills()
# ['agent-architect', 'tool-designer', ...]
```

#### 启用/禁用 Skills
```python
registry.enable_skill('learning-coach')
registry.disable_skill('frontend-reviewer')
```

#### 管理 Skill 源
```python
# 添加新源
registry.add_skill_source(
    name="custom-hub",
    url="https://example.com/skills.json",
    description="Custom skill hub"
)

# 禁用源
registry.disable_skill_source("skillshub")

# 获取启用的源 URL
urls = registry.get_skill_source_urls()
```

#### 获取注册状态
```python
status = registry.to_dict()
print(status)
# {
#   'version': '1.0',
#   'timestamp': '...',
#   'enabled_skills': [...],
#   'enabled_tools': [...],
#   'skill_sources': [...],
#   'custom_tool_paths': [...]
# }
```

### REST API 使用

#### 获取注册状态
```bash
curl http://localhost:8000/api/registry
```

#### 添加 Skill 源
```bash
curl -X POST http://localhost:8000/api/registry/sources \
  -H "Content-Type: application/json" \
  -d '{
    "name": "my-skills",
    "url": "https://example.com/skills.json",
    "description": "My skill collection"
  }'
```

#### 搜索 Skills（使用注册的源）
```bash
curl "http://localhost:8000/api/skills/remote/search?query=design"
```

#### 启用 Tool
```bash
curl -X POST http://localhost:8000/api/tools/calculator/enable
```

## 最佳实践

### 1. 配置管理
- 始终在 `registry.json` 中维护配置状态
- 避免硬编码启用/禁用逻辑
- 定期备份 `registry.json`

### 2. Skill 源管理
- 为每个源提供清晰的描述
- 验证源 URL 的可访问性
- 使用有意义的源名称
- 定期检查源的可用性

### 3. 工具管理
- 在 Registry 中显式记录已启用的工具
- 提供工具的清晰描述
- 定期审查启用的工具列表

### 4. API 使用
- 始终检查 API 返回的状态码
- 处理网络错误和超时
- 缓存注册状态以提高性能

## 注意事项

### 循环导入
Registry、Skills 和 Tools 模块使用延迟导入来避免循环依赖：
```python
def _get_registry():
    global _registry
    if _registry is None:
        from app.registry import Registry
        # ...
    return _registry
```

### 线程安全
Registry 的文件操作不是线程安全的。在多线程环境中使用时需要添加锁。

### 持久化
所有更改都立即写入 `registry.json`。确保文件系统有足够的权限。

## 扩展建议

### 未来功能
1. **版本管理**：支持 Registry 配置的版本控制
2. **验证**：验证 Skill 源的有效性
3. **缓存**：缓存远程 Skill 源以提高性能
4. **监控**：监控 Skill 源的可用性
5. **权限控制**：基于用户角色的访问控制
6. **自动更新**：定期更新 Skill 源
