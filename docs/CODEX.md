# 四季列车 · Codex 主题

## 在侧栏或对话中打开

1.2.0 起，插件用同一个 [MCP Apps 页面](https://developers.openai.com/plugins/build/extensions) 提供全局侧栏和会话入口。需要支持这些功能的 Codex 桌面版和 Node.js 20+。安装后重新打开客户端，点击左侧「四季列车」。若客户端折叠了入口，可查看「更多」，或在本地新会话中说「打开四季列车控制面板」。不同版本的入口排列可能不同。

全局入口打开完整场景。对话入口可以边聊天边看列车。每个面板独立绘制，不改变聊天区背景。在「场景参数」里设置季节、循环方式、车速和云层。按住车头、鸣笛按钮或 W 键鸣笛，按 H 或点右上角的按钮收起和恢复参数。页面会尝试把参数保存在本地，存储受限时仍可在当前面板内操作。

### 为什么任务管理器里会有 Node

Codex 通过[本机标准输入输出](https://developers.openai.com/plugins/deploy/desktop-only)启动插件。一个 Node 子进程向客户端列出两个入口，提供插件自带的图标和 HTML。它没有独立窗口，不监听端口，不读取对话，也不负责绘制动画。进程存续时间由客户端管理，关闭页面后客户端可能继续保留连接。无需启动 `FourSeasonsTrain.exe`。

希望单独体验页面时，可用浏览器直接打开 [panel.html](../plugins/four-seasons-train/skills/train-themes/assets/panel.html)。离线文件不需要 Node。已经运行 1.1.0 [Windows 叠加层](WINDOWS.md)的用户可在托盘点「还原并退出」，保留安装文件不会影响插件。

## 可选配色

解压整个 `codex-themes.zip`，用浏览器打开 [主题预览](../plugins/four-seasons-train/skills/train-themes/assets/index.html)。选择春樱、夏林、秋日或冬夜，点击「复制桌面主题」。浏览器不允许直接写入剪贴板时，页面会选中主题代码，可手动复制。列车动画运行在这个本地预览页里。

## Codex 桌面版

打开「设置 → 外观」，进入对应的浅色或深色主题，选择「导入主题」，粘贴整行代码并确认。也可直接打开下表中的文本，复制从 `codex-theme-v1:` 开始的整行。桌面主题修改界面颜色和代码配色，插件不会改写应用文件。想保留自己的旧配色，可以先在外观里复制当前主题。

| 主题 | 明暗 | 桌面版 | 终端 |
| --- | --- | --- | --- |
| 春樱 | 浅色 | [复制代码](../plugins/four-seasons-train/skills/train-themes/assets/desktop/spring.txt) | [春樱](../plugins/four-seasons-train/skills/train-themes/assets/cli/train-spring.tmTheme) |
| 夏林 | 深色 | [复制代码](../plugins/four-seasons-train/skills/train-themes/assets/desktop/summer.txt) | [夏林](../plugins/four-seasons-train/skills/train-themes/assets/cli/train-summer.tmTheme) |
| 秋日 | 深色 | [复制代码](../plugins/four-seasons-train/skills/train-themes/assets/desktop/autumn.txt) | [秋日](../plugins/four-seasons-train/skills/train-themes/assets/cli/train-autumn.tmTheme) |
| 冬夜 | 深色 | [复制代码](../plugins/four-seasons-train/skills/train-themes/assets/desktop/winter.txt) | [冬夜](../plugins/four-seasons-train/skills/train-themes/assets/cli/train-winter.tmTheme) |

## 安装插件

装有 Codex CLI 时，可直接从公开仓库安装。

```sh
codex plugin marketplace add fourzkw/four-seasons-train
codex plugin add four-seasons-train@fourzkw
```

已安装旧版时，先执行 `codex plugin marketplace upgrade fourzkw`，再执行 `codex plugin add four-seasons-train@fourzkw`。用 `codex plugin list --marketplace fourzkw` 检查版本和启用状态。

本地安装也可在解压目录执行 `codex plugin marketplace add .`，再执行上方的第二条命令。完整保留 `.agents`、`.codex-plugin`、`.mcp.json`、`mcp/` 和 `skills/`。如果入口未加载，检查 `node --version`、插件开关和本地 MCP 权限，完全退出并重新打开客户端。

## Codex CLI 高亮

用预览页下载喜欢的配色，或从 `assets/cli/` 复制 `.tmTheme` 文件到 `$CODEX_HOME/themes/`。默认位置是 `~/.codex/themes/`，Windows 上是 `$HOME\.codex\themes\`。启动 Codex，在 `/theme` 中选取。终端主题用于代码和差异高亮。移除时先换回原主题，删除对应的 `train-*.tmTheme`。插件可用 `codex plugin remove four-seasons-train@fourzkw` 移除。

参考 [Codex 外观设置](https://learn.chatgpt.com/docs/reference/settings)、[插件结构](https://developers.openai.com/plugins/build/plugins)、[终端主题](https://learn.chatgpt.com/docs/cli-customization) 和 [桌面主题格式说明](https://github.com/mcpso/awesome-codex-themes#app-codex-theme-v1-import-strings)。
