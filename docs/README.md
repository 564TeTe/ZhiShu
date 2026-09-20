# 知枢文档

[项目首页](../README.md) · [上手指南](getting-started.md) · [问题反馈](https://github.com/564TeTe/ZhiShu/issues)

## 使用知枢

| 文档 | 内容 |
| --- | --- |
| [上手指南](getting-started.md) | 环境、安装、启动与常见问题 |
| [项目总览](zhishu-project.md) | 产品范围、核心概念与能力边界 |
| [演示手册](demo-runbook.md) | 在隔离工作区复现完整任务链路 |
| [演示证据](demo-evidence.md) | 真实运行的脱敏记录与验收结果 |

## 理解与参与开发

- [系统架构](architecture.md)：模块职责与数据流。
- [Runtime Protocol](runtime-protocol.md)：控制面与执行面的跨进程契约。
- [仓库结构](repository-layout.md)：源码、静态资源、脚本与文档的归属。
- [Control Plane](../control-plane/README.md)：Java 控制面的开发与验证。
- [贡献指南](../CONTRIBUTING.md)：修改、测试与提交约定。
- [实施进度](implementation-progress.md)：已完成批次、验证入口与剩余风险。

<details>
<summary>技术讲解与项目复盘</summary>

- [面试讲解提纲](interview-guide.md)
- [简历项目整理](resume-project.md)
- [Node 影响范围](node-impact-map.md)
- [权限 Hook 验证](permission-hook-spike.md)

</details>

<details>
<summary>设计计划与阶段记录</summary>

以下文档保留编写当时的设计与范围；其中的计划项不代表已经交付的功能。

- [新任务中心与项目大脑总计划](知枢_新任务中心与项目大脑_建设总计划_v1.0.md)
- [任务中心 2 设计与实施记录](知枢_任务中心2_设计与实施记录_v1.0.md)
- [任务中心后续迭代](agent-task-center-next-iteration-plan.md)
- [现有能力整合路线](existing-capabilities-integration-roadmap.md)
- [多执行器切换计划](multi-executor-provider-switch-plan.md)
- [改进路线](improvement-roadmap.md)
- [阶段 0：执行契约](知枢_阶段0_执行契约基线_v1.0.md)
- [阶段 1：项目变化订阅](知枢_阶段1_项目变化订阅设计_v1.0.md)
- [阶段 2：项目标识与工作区绑定](知枢_阶段2_Project_Identity与Workspace_Binding基线_v1.0.md)
- [阶段 8：日常执行与恢复](知枢_阶段8_日常执行操作与恢复说明_v1.0.md)
- [阶段 8.2：任务归档与追溯](知枢_阶段8.2_任务归档筛选搜索与历史追溯说明_v1.0.md)
- [阶段 8.3：断线恢复与运行指标](知枢_阶段8.3_项目订阅断线恢复与运行指标说明_v1.0.md)
- [阶段 8.4：默认入口切换](知枢_阶段8.4_默认入口切换与G8收口说明_v1.0.md)
- [阶段 9.1：State Steward 服务端](知枢_阶段9.1_State_Steward服务端基线说明_v1.0.md)
- [阶段 9.2：State Steward 审阅](知枢_阶段9.2_State_Steward生产适配与前端审阅说明_v1.0.md)
- [阶段 10.1A：并行调度提案与租约](知枢_阶段10.1A_并行调度提案与Workspace_Lease安全基线说明_v1.0.md)
- [阶段 10.1B：工作区分配](知枢_阶段10.1B_Workspace_Provisioner安全基线说明_v1.0.md)
- [阶段 10.1C：Git Worktree 安全范围](知枢_阶段10.1C_Git-backed_Worktree适配器安全范围确认_v1.0.md)

</details>

## 维护与来源

- [更新记录](../CHANGELOG.md) · [上游历史日志](archive/upstream-changelog.md)
- [GitHub 展示维护](maintainers/github-presentation.md)
- [许可证](../LICENSE) · [版权与第三方声明](../NOTICE)

本地聊天记录、浏览器调试产物、日志、数据库和构建产物由 `.gitignore` 排除。用于首页的公开图片单独放在 `docs/assets/`。
