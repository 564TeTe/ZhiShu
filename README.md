<picture>
  <source media="(max-width: 600px)" srcset="docs/assets/hero-mobile.svg" />
  <img src="docs/assets/hero.svg" alt="知枢，本地 AI 研发工作台。固定折扣修复演示中，通过的测试从 1 项增至全部 3 项。" width="100%" />
</picture>

让 AI 在你的代码仓库里完成一次可以验收的修改。你先确认计划，按项目策略决定是否放行工具调用，最后对照文件变更和测试报告判断能否交付。需要返工时，每次尝试的记录都可以回看。

**[看一次真实修复](docs/demo-evidence.md)　·　[查看工作台](#任务中心)　·　[阅读工程实现](#工程设计)　·　[本地运行](#本地运行)**

## 一次折扣修复，怎样算完成？

示例项目要求折扣率介于 0 和 50% 之间，超出范围时取最近的边界值。原函数直接相乘，导致一笔 200 元的订单在输入 80% 时，算出了 160 元折扣。正确结果是 100 元。[折扣函数](demo-repository/src/pricing.mjs) · [三个测试用例](demo-repository/test/pricing.test.mjs)

| 任务 | 这次运行留下了什么 |
| --- | --- |
| 定位缺陷 | Claude 只读检查代码与用例，记录负数和超额两个失败场景。 |
| 修改代码 | 写入策略要求先审批 `Edit`。获准后，Agent 修改折扣函数并留下文件变更记录。 |
| 验证并交付 | 执行测试的 `Bash` 请求经过审批。Agent 交付测试报告和摘要后，验收脚本在修复后的工作区独立再跑一次测试。 |

**修复前通过 1/3，独立复测通过 3/3。** 2026 年 8 月 12 日的两轮演示分别使用全新的示例仓库，均得到这一结果。两轮均调用真实 Claude，演示脚本自动批准预设任务的写入和测试请求。[逐轮验收记录](docs/demo-evidence.md) · [复现这次演示](docs/demo-runbook.md)

## 任务中心

![知枢任务中心的折扣修复示例。上方显示任务目标和当前步骤，中部设置工具授权方式，下方列出执行路线。](docs/assets/task-center.png)

*任务中心组件渲染的示例界面，使用演示数据。* 在同一项目里，你可以从对话进入任务，查看下一步、调整授权策略，或在验收后继续跟进。项目大脑保留上下文、决策和资料。[产品与工作流](docs/zhishu-project.md)

## 工程设计

知枢在 CloudCLI / Claude Code UI 的对话、终端、文件和 Git 工作区基础上，扩展了任务编排、项目大脑、审批和证据验收。普通对话由 Node 直接连接 Agent。正式任务由 Spring Boot 控制面管理状态，Node Runtime 在本地工作区执行。[上游项目](https://github.com/siteboon/claudecodeui) · [系统架构](docs/architecture.md)

| 设计问题 | 实现与源码 |
| --- | --- |
| 重试后怎样保留上次现场？ | 每次重试创建新的 Attempt，旧事件和产物仍归属原来的执行记录。[重试流程](control-plane/src/main/java/com/zhishu/task/TaskControlService.java) · [创建执行记录](control-plane/src/main/java/com/zhishu/task/TaskOrchestrator.java) |
| 谁决定一次工具调用能否执行？ | Node 按工具和项目策略评估请求，需要确认时挂起调用。控制面记录审批决定，再将结果送回运行时。[运行时策略](server/modules/runtime/runtime-approval-policy.service.ts) · [审批服务](control-plane/src/main/java/com/zhishu/approval/ApprovalService.java) |
| 执行中途断线，怎样找回记录？ | Node 先把事件写入 SQLite Outbox，上报失败时退避重试。控制面去重入库，客户端重连后按 SSE 游标补读历史。[事件上报](server/modules/runtime/runtime-event-reporter.service.ts) · [接收去重](control-plane/src/main/java/com/zhishu/event/RuntimeEventIngestionService.java) · [游标回放](control-plane/src/main/java/com/zhishu/event/TaskEventStreamService.java) |

React 18 / TypeScript · Node.js 22 · Java 21 / Spring Boot · PostgreSQL / SQLite

<details>
<summary>查看任务、审批与执行事件的数据流</summary>

```mermaid
flowchart LR
    UI["React 任务中心"] --> BFF["Node BFF"]
    BFF --> CP["Spring Boot 控制面"]
    CP --> PG[(PostgreSQL)]
    CP -->|任务 / 取消 / 审批| RT["Node Runtime"]
    RT --> AG["Agent · 本地工作区"]
    RT --> SQ[("SQLite · 事件 Outbox")]
    RT -->|执行事件| CP
```

</details>

当前主要面向单机与本地工作区。Claude Code、Codex 和 OpenCode 的可用能力取决于本机安装、认证和运行时配置。[运行协议](docs/runtime-protocol.md) · [实现进度与边界](docs/implementation-progress.md)

## 本地运行

准备 Git、Node.js 22、JDK 21、Maven 3.9+、运行中的 Docker Compose 环境，以及已完成认证的 Claude Code CLI。当前启动器会检查 Claude CLI，完整演示会调用已配置的模型。

```sh
git clone https://github.com/564TeTe/ZhiShu.git
cd ZhiShu
npm ci
```

首次运行时复制配置文件，按其中注释填写本机配置，再启动服务。

| 平台 | 首次复制配置 | 启动 | 停止 |
| --- | --- | --- | --- |
| Windows PowerShell | `Copy-Item .env.example .env` | `.\start.bat` | `.\stop.bat` |
| macOS / Linux | `cp .env.example .env` | `bash start.sh` | `bash stop.sh` |

启动后打开 [本地工作台](http://127.0.0.1:3001)。[上手与排障](docs/getting-started.md) · [演示手册](docs/demo-runbook.md)

<details>
<summary>开发者验证命令</summary>

```sh
npm run typecheck
npm run build
npm test
npm run demo:test
```

[Java 控制面验证](control-plane/README.md) · [仓库结构](docs/repository-layout.md)

</details>

## 开源与致谢

感谢 Siteboon 与 CloudCLI 贡献者提供项目基础。知枢以 AGPL-3.0-or-later 发布。[许可证](LICENSE) · [版权与第三方声明](NOTICE) · [贡献指南](CONTRIBUTING.md) · [文档导航](docs/README.md) · [更新记录](CHANGELOG.md)
