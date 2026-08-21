# 参与知枢开发

感谢你关注知枢。知枢是一个持续迭代中的 AI 研发协作工作台，欢迎提交问题、文档改进、界面优化和可复现的代码修复。

知枢目前以单机开发和隔离演示为主。提交改动前，请先确认它不会破坏普通 Chat、终端、文件、Git 或正式任务的执行与验收链路。

## 提交前先确认

- 先搜索 [已有 Issues](https://github.com/564TeTe/ZhiShu/issues) 和 [Pull Requests](https://github.com/564TeTe/ZhiShu/pulls)，避免重复工作。
- 新功能或较大的界面调整，建议先创建 [Issue](https://github.com/564TeTe/ZhiShu/issues/new) 说明目标、使用场景和影响范围。
- Bug 修复可以直接提交 PR，但请附上复现步骤、预期行为和实际行为。
- 不要提交 `.env`、API Key、运行日志、数据库文件、个人路径或本机生成的截图。

## 开发环境

- Node.js 22（见 [.nvmrc](.nvmrc)）
- Java 21（Control Plane）
- Docker Desktop（PostgreSQL 与隔离演示）
- 需要使用的 Agent CLI 或 API 凭据

## 开始开发

```bash
git clone https://github.com/564TeTe/ZhiShu.git
cd ZhiShu
npm install
```

复制 `.env.example` 为 `.env`，只在本机填写配置。日常前端与 Node 执行面开发可以运行：

```bash
npm run dev
```

完整控制面和 PostgreSQL 环境请使用根目录的一键启动脚本：

```bash
# Windows：双击 start.bat
bash start.sh
```

默认前端地址为 `http://localhost:3001`。停止服务时使用对应的 `stop.bat` 或 `bash stop.sh`。

## 项目结构

```text
ZhiShu/
├── src/                  # React + TypeScript 前端
│   ├── components/       # 页面与交互组件
│   ├── contexts/         # 全局状态与运行时上下文
│   ├── hooks/             # 前端复用逻辑
│   └── i18n/             # 多语言资源
├── server/               # Node.js 执行面与原有本地能力
├── control-plane/        # Java 21 + Spring Boot 控制面
├── database/             # PostgreSQL Flyway 迁移
├── contracts/            # Runtime Protocol、OpenAPI 与 JSON Schema
├── shared/               # 前后端共享类型和协议定义
├── public/               # Logo、图标和静态资源
├── scripts/              # 启动、演示、验证和发布脚本
└── docs/                 # 架构、演示证据和建设记录
```

任务中心相关改动请优先放在新 `task-center` 模块中，不要修改或复制 Legacy AgentTaskCenter，除非 Issue 明确说明需要处理兼容问题。

## 验证要求

提交 PR 前，至少运行与改动范围匹配的检查：

```bash
npm run typecheck
npm run build
npm test
```

涉及任务中心、Runtime Protocol、审批、事件或 Artifact 时，还应运行隔离演示：

```bash
npm run demo:check
npm run demo:start
npm run demo:verify
npm run demo:stop
```

涉及前端视觉时，请提供桌面端和移动端截图，并说明使用的主题、壁纸和测试数据。涉及 `server/` 或 `control-plane/` 时，请同时补充针对性回归测试，不能只依赖手工验证。

## 修改原则

- 保持普通 Chat 和正式 AgentTask 两条路径的边界，不要为了复用 UI 直接绕过控制面状态机。
- Task、Attempt、Approval、Runtime Event 和 Artifact 的状态语义必须与现有契约一致。
- 高风险文件写入、命令执行、测试和集成操作不能被 UI 简化为无确认的直接执行。
- 不把尚未实现的 Heartbeat / Lease、操作系统级沙箱、多 Worker 调度或生产部署能力写成已完成。
- 优先复用现有组件、API、协议和测试夹具，避免无关重构。

## 提交信息

项目使用 Conventional Commits：

```text
<type>(可选范围): <简短说明>
```

常用类型：

| 类型 | 用途 |
| --- | --- |
| `feat` | 新功能 |
| `fix` | Bug 修复 |
| `docs` | 文档改动 |
| `style` | 样式或格式调整 |
| `refactor` | 不改变行为的重构 |
| `test` | 测试新增或修复 |
| `chore` | 工程配置或依赖维护 |

示例：

```text
feat(task-center): 优化任务结果展示
fix(runtime): 修复事件重放顺序
docs: 更新知枢演示手册
```

## Pull Request

PR 描述请包含：

- 改动解决了什么问题，以及影响哪些用户流程；
- 关键实现和兼容性说明；
- 已运行的测试命令及结果；
- UI 改动的桌面端、移动端截图或录屏；
- 关联的 Issue，以及是否包含数据库迁移或配置变更。

请保持一个 PR 聚焦一个主题，不要混入无关格式化、重命名或依赖升级。

## 许可证

提交贡献即表示同意你的代码和文档按 [AGPL-3.0-or-later](LICENSE) 发布，并接受许可证第 7 节中的附加条款。
