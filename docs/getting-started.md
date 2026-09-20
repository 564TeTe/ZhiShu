# 上手指南

[返回项目首页](../README.md) · [文档导航](README.md)

## 1. 准备环境

| 依赖 | 要求 | 用途 |
| --- | --- | --- |
| Git | 可在终端中运行 | 克隆源码、工作区与版本管理 |
| Node.js / npm | 推荐 Node.js 22，与 `.nvmrc` 一致 | 前端构建与 Node Runtime |
| JDK | 21 | Java 控制面 |
| Maven | 3.9+，`mvn` 在 PATH 中 | 构建控制面；仓库当前未提供 Maven Wrapper |
| Docker / Compose | CLI 可用，daemon 已运行 | 启动 PostgreSQL |
| Claude Code CLI | `claude` 命令可用，并配置好认证 | 当前启动器预检与固定真实任务演示 |

应用还有 Codex、OpenCode 接入配置；它们的安装、认证和工具能力分别管理。当前固定 Demo 使用 Claude，不等于所有 Provider 的能力完全一致。

## 2. 获取源码与配置

```bash
git clone https://github.com/564TeTe/ZhiShu.git
cd ZhiShu
npm ci
```

Windows PowerShell：

```powershell
Copy-Item .env.example .env
```

macOS / Linux：

```bash
cp .env.example .env
```

仅在首次配置时复制，避免覆盖已有 `.env`。按示例文件中的注释填写所需配置；不要把密钥、令牌或本机数据库提交到 Git。

可选的插件开发模板使用 Git submodule，需要时运行：

```bash
git submodule update --init plugins/starter
```

## 3. 检查并启动

```bash
npm run demo:check
```

修复输出中的 `FAIL` 项后启动：

| 平台 | 启动 | 停止 |
| --- | --- | --- |
| Windows | 双击 `start.bat`，或 PowerShell 执行 `.\start.bat` | `stop.bat` / `.\stop.bat` |
| macOS / Linux | `bash start.sh` | `bash stop.sh` |
| 跨平台 npm 入口 | `npm run zhishu:start` | `npm run zhishu:stop` |

启动器会构建前后端及 Java 控制面，并启动 PostgreSQL、Spring 与 Node。首次构建需要下载依赖，请等待健康检查通过。

默认入口：**http://127.0.0.1:3001**。停止脚本保留数据库卷，仅停止它管理的进程；具体复用与停止规则见 [演示手册](demo-runbook.md)。

## 4. 完成一次演示

服务启动后，在项目根目录执行：

```bash
npm run demo:verify
```

演示会创建隔离工作区，依次验证只读分析、审批写入、审批测试与产物总结。它会调用真实模型，并自动批准本轮固定演示中的写入和测试请求。完整步骤、运行证据和边界见 [演示手册](demo-runbook.md)。

## 开发模式

修改前端或 Node 服务时可以运行：

```bash
npm run dev
```

这个命令只启动 Vite 和 Node 开发服务，不启动 PostgreSQL 与 Java 控制面。完整任务中心还需要 [Control Plane](../control-plane/README.md) 中的依赖和配置。不要同时运行占用相同 Node 端口的一键启动栈与开发服务。前端开发地址以 Vite 的终端输出为准。

## 常见问题

| 现象 | 排查方式 |
| --- | --- |
| `mvn` 或 JDK 不可用 | 确认 Maven 已加入 PATH，`JAVA_HOME` 指向 JDK 21；重新打开终端 |
| Docker 检查失败 | 启动 Docker Desktop / daemon，确认 `docker info` 和 `docker compose version` 可运行 |
| Claude CLI 检查失败 | 确认 `claude` 在 PATH 中可用；环境检查通过后，还需确保模型认证有效 |
| 3001 / 8080 端口冲突 | 查看占用进程；先用 `npm run zhishu:stop` 停止此前由启动器创建的服务 |
| 页面能打开，任务中心不可用 | 检查 Spring、PostgreSQL 和运行时配置；查看 `.zhishu-demo/logs/` |
| 首次构建失败 | 先检查 `npm ci`、Maven 仓库与网络，再查看启动日志中的首个错误 |

反馈问题时附上系统、Node / Java 版本、复现步骤和脱敏错误日志。请勿附上 `.env`、认证信息或数据库原文件。
