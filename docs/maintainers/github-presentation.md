# GitHub 展示维护

[返回文档导航](../README.md)

## 仓库简介

仓库首页右侧 **About → Edit** 使用以下简介。

> 知枢 · 本地 AI 研发工作台。React / TypeScript 工作台、Java 21 / Spring Boot 控制面与 Node.js 执行器协作，通过 PostgreSQL 和 SQLite 记录任务、审批与执行事件。

仓库主题

```text
ai-agent claude-code developer-tools nodejs postgresql react self-hosted spring-boot sqlite typescript workflow-orchestration
```

Website 仅填写实际可访问的项目站点；尚无独立网站时留空。没有使用的 Packages、Deployments 等侧栏条目可以在 About 编辑界面中取消展示，实际存在的 Releases 保留。

这些是 GitHub 仓库设置，提交 README 不会自动更新。操作路径参考 [GitHub Topics 文档](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics)。

## 图片与分享卡片

| 文件 | 用途 |
| --- | --- |
| [logo-zhishu.svg](../../public/logo-zhishu.svg) | README 标题旁的小标识，项目名与简介使用 GitHub 原生文字 |
| [桌面架构图](../assets/task-architecture.svg) · [窄屏架构图](../assets/task-architecture-mobile.svg) | 独立的任务链路参考图 |
| [task-center.png](../assets/task-center.png) | 当前任务中心组件的界面截图，使用示例项目与数据 |
| [social-preview.png](../assets/social-preview.png) | 仓库分享卡片，1280 × 640 |

在仓库 **Settings → General → Social preview** 上传分享卡片。GitHub 推荐 1280 × 640，并要求 PNG / JPG / GIF 小于 1 MB；参考 [GitHub 分享预览文档](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview)。

更新截图时，应使用当前界面、公开的示例项目和演示数据。保留图片下方的示例说明；真实运行结果放在 [演示证据](../demo-evidence.md) 中。截图内不出现认证信息、私人目录或其他项目的会话。

## 展示内容分工

- 根目录 README：项目用途、界面、主要能力、启动方式与文档入口。
- 上手指南：完整前置条件、开发模式与问题排查。
- 文档导航：使用指南、工程资料和折叠的阶段记录。
- CHANGELOG：知枢的变更入口；继承的版本记录在 `docs/archive/` 中保留。
- LICENSE / NOTICE：保留完整的开源来源与声明。

旧外语 README 描述的是上游 CloudCLI，已移出当前展示；后续翻译应以知枢 README 为准。应用自身的多语言界面不受影响。

## 发布与兼容性

当前源码仍保留上游 npm 包名、CLI 命令、桌面协议和部分发布工作流。它们涉及运行与分发兼容性，不能作为展示素材随意删除。不要把上游 npm 包的安装命令当成知枢安装方式；当前以克隆本仓库启动为准。正式分发前另行核对包命名空间、桌面应用标识、Docker 镜像仓库和发布凭据。
