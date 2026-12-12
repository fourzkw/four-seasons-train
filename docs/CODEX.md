# 四季列车 · Codex 主题

## 让列车覆盖整个聊天窗口

1. 需要 Windows x64、.NET Framework 4.8、WebView2 运行时、Node.js 20+ 和支持 [MCP Apps](https://developers.openai.com/plugins/build/extensions) 的 ChatGPT 桌面客户端。先关闭旧版托盘程序或在当前面板关掉聊天背景。
2. [下载 Windows 绘图组件](https://github.com/fourzkw/four-seasons-train/releases/latest/download/four-seasons-windows.zip)，完整解压，在解压目录打开 PowerShell 运行 `.\install.ps1`。插件和组件都需 1.3.2 或更高版本。无需打开开始菜单里的托盘程序。
3. 按下方说明安装或更新插件。到本地会话发送「开启四季列车聊天背景」，或在「更多」中查找 **四季列车** 并打开背景开关。如果客户端支持固定，可以把入口固定到左侧。桌面链接为 `codex://plugins/four-seasons-train@fourzkw/app/train_home`。
4. 面板中选择春樱、夏林、秋日或冬夜，调整浓度、车速、云层和循环方式。文字难读时降低画面浓度，并开启「淡化文字区与输入区」。选择「固定」即可停留在一季。面板收起后动画继续播放。

在「更多场景参数 → 帧率上限」可选 15、20、30 或 60 FPS。首次使用默认 60 FPS，升级会保留旧的上限。若之前设为 24 FPS，选 60 FPS 可提高流畅度，选 30 FPS 可减少资源占用。窗口失去焦点但仍完整可见时，上限自动降到 30 FPS 或你选择的更低值。返回前台会自动恢复。面板显示的「绘制」是最近一段时间内场景每秒绘制的帧数，Windows 合成后实际显示的帧数可能更低。

关闭背景时，切换面板中的开关或发送「关闭四季列车背景」。如要卸载或停用插件，建议先关闭背景。首次安装默认关闭。对话和侧栏共用同一份本机设置。1.2 版中已经打开的动画卡片或旧 HTML 标签页可以关闭，新版面板仅显示控制项。旧版独立托盘模式和插件模式不能同时使用。

### 为什么任务管理器里会有 Node

Codex 通过[本机标准输入输出](https://developers.openai.com/plugins/deploy/desktop-only)连接 Node 子进程。它提供入口和面板，读取及更新本机参数。它不监听端口，也不读取对话。启用后，插件启动 `FourSeasonsTrain.exe --overlay`，通过 WebView2 绘制可穿透的透明图层。它位于窗口上方，可能轻微改变文字对比度，不修改 ChatGPT 客户端或系统启动项。

窗口最小化或失去焦点并被遮挡时图层隐藏并暂停。另一块显示器上的聊天窗口仍完整可见时可以继续播放。ChatGPT 所有主窗口关闭数秒后绘图进程退出。下次插件服务加载时，已启用的背景会恢复。设置和状态位于 `%LOCALAPPDATA%\FourSeasonsTrain\overlay`。独立打开 panel.html 无法控制绘图组件。若没有画面，请在本地会话发送「检查四季列车背景状态」，确认已安装 Windows 组件且未打开旧版托盘。[Windows 使用说明](WINDOWS.md)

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
