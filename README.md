<div align="center">
  <img src="docs/assets/hero.svg" alt="知枢 ZhiShu — 把目标变成可验收的研发任务" width="100%" />
  <h1>知枢 · AI 研发协作工作台</h1>
  <p>在一个项目里完成对话、计划、执行、审批与验收，让每轮 AI 编程都能继续跟进。</p>
  <p>
    <a href="#界面预览">界面预览</a> ·
    <a href="#快速开始">快速开始</a> ·
    <a href="docs/README.md">文档</a> ·
    <a href="docs/architecture.md">架构</a> ·
    <a href="https://github.com/564TeTe/ZhiShu/issues">反馈</a>
  </p>
  <p>
    <img src="https://img.shields.io/badge/Node.js-22-43853d?style=flat-square" alt="Node.js 22" />
    <img src="https://img.shields.io/badge/Java-21-b46736?style=flat-square" alt="Java 21" />
    <img src="https://img.shields.io/badge/React-18-287ca0?style=flat-square" alt="React 18" />
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0--or--later-555?style=flat-square" alt="AGPL-3.0-or-later" /></a>
  </p>
</div>

知枢面向希望在本地项目中使用 AI 编程的开发者：先确认要做什么，再查看 Agent 的执行过程，最后根据文件变更和测试证据验收。需要调整时，可以继续跟进，并保留每次尝试的记录。

项目基于 [CloudCLI / Claude Code UI](https://github.com/siteboon/claudecodeui) 进行二次开发，重点扩展了任务编排、项目大脑、审批和证据验收。当前持续开发中，适合本地体验与技术研究。

## 界面预览

![知枢任务中心：任务目标、下一步操作与执行路线](docs/assets/task-center.png)

<p align="center"><sub>使用当前任务中心组件渲染的界面示例；任务、状态和模型信息为演示数据，不代表一次真实执行结果。</sub></p>

## 从目标到结果

**描述目标 → 确认步骤 → Agent 执行 → 查看证据并验收**

| 你要做的事 | 知枢提供的支持 |
| --- | --- |
| 把想法拆成可执行步骤 | 任务中心关联目标、计划和工作单，先确认方案再进入执行 |
| 在项目里持续协作 | 对话、终端、文件和 Git 共用项目上下文；项目大脑记录状态、决策和资料 |
| 看清 Agent 正在做什么 | 展示运行状态、工具调用和执行历史，支持停止、重试与跟进 |
| 决定哪些操作可以执行 | 风险操作按策略暂停审批，保留决策记录 |
| 判断工作是否完成 | 汇集摘要、文件变化和测试报告，分别呈现 Agent 声明、系统证据与人工验收 |

支持 Claude Code、Codex、OpenCode 等接入线路；可用模型和工具能力取决于本机安装、认证及运行时配置。

## 快速开始

**准备环境：** Git、Node.js 22、JDK 21、Maven 3.9+、Docker（含 Compose，daemon 已启动），以及已安装并配置认证的 Claude Code CLI。当前一键启动器会检查 Claude CLI，固定演示也使用它。

```bash
git clone https://github.com/564TeTe/ZhiShu.git
cd ZhiShu
npm ci
```

复制 `.env.example` 为 `.env`，按文件注释配置本机环境：

| 平台 | 复制配置 | 启动 | 停止 |
| --- | --- | --- | --- |
| Windows PowerShell | `Copy-Item .env.example .env` | `.\start.bat` | `.\stop.bat` |
| macOS / Linux | `cp .env.example .env` | `bash start.sh` | `bash stop.sh` |

启动器会构建并启动 PostgreSQL、Spring 控制面和 Node 服务。默认访问 **http://127.0.0.1:3001**。

首次安装、开发模式和常见问题见 [上手指南](docs/getting-started.md)。想复现完整任务链路，见 [演示手册](docs/demo-runbook.md)；真实 Agent 演示会调用你配置的模型。

## 技术结构

```mermaid
flowchart LR
    UI["React 工作台"] --> BFF["Node BFF"]
    BFF --> CP["Spring Boot 控制面"]
    CP --> PG[(PostgreSQL)]
    CP -->|任务 / 取消 / 审批| RT["Node Runtime"]
    RT --> AG["Agent → 项目工作区"]
    RT --> SQ[("SQLite · 事件 Outbox")]
    RT -->|执行事件| CP
```

控制面管理任务状态、审批和证据；执行面连接 Agent 与工作区，通过事件回传结果。普通对话和正式任务保留各自的入口。详细职责与时序见 [系统架构](docs/architecture.md) 和 [Runtime Protocol](docs/runtime-protocol.md)。

## 验证与当前范围

仓库提供可重复的隔离演示：**只读分析 → 审批写入 → 审批测试 → 产物总结**，覆盖事件回放、终态和安全停止。已有运行记录见 [演示证据](docs/demo-evidence.md)，本机复现命令见 [演示手册](docs/demo-runbook.md)。

当前以单机运行和本地工作区为主要使用方式。多 Worker 调度、操作系统级沙箱、完整团队权限等不作为现有生产能力承诺；阶段实验和已知边界见 [实施进度](docs/implementation-progress.md)。

<details>
<summary>开发者验证命令</summary>

```bash
npm run typecheck       # 前后端类型检查
npm run build           # 前后端生产构建
npm test                # Node 服务端测试
npm run demo:test       # 启动 / 演示脚本测试
```

Java 控制面的验证方法见 [Control Plane](control-plane/README.md)。

</details>

## 继续了解

| 想了解什么 | 入口 |
| --- | --- |
| 安装、启动与问题排查 | [上手指南](docs/getting-started.md) |
| 产品范围与核心概念 | [项目总览](docs/zhishu-project.md) |
| 系统设计与工程实现 | [架构](docs/architecture.md) · [协议](docs/runtime-protocol.md) · [仓库结构](docs/repository-layout.md) |
| 实际演示与验证记录 | [演示手册](docs/demo-runbook.md) · [演示证据](docs/demo-evidence.md) |
| 设计决策与建设历史 | [文档导航](docs/README.md) · [更新记录](CHANGELOG.md) |

欢迎提交 [问题反馈](https://github.com/564TeTe/ZhiShu/issues) 或改进建议，参与开发前请阅读 [贡献指南](CONTRIBUTING.md)。

## 开源与致谢

感谢 [Siteboon 与 CloudCLI 贡献者](https://github.com/siteboon/claudecodeui) 提供的项目基础。知枢以 [AGPL-3.0-or-later](LICENSE) 发布，原项目版权和第三方声明保留在 [NOTICE](NOTICE) 中。
