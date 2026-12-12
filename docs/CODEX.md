# 四季列车 · Codex 主题

## 在 Codex 窗口中显示动态列车

Windows x64 用户可[下载管理器](https://github.com/fourzkw/four-seasons-train/releases/latest/download/four-seasons-windows.zip)。完整解压并启动 `FourSeasonsTrain.exe` 即可体验。图层允许鼠标穿透，切走时自动隐藏。用托盘图标切换季节、调整云层或退出。无需导入桌面配色。

若要从对话直接控制，请按[安装说明](WINDOWS.md)执行压缩包内的 `install.ps1`，再安装下方的 Codex 插件。在新会话说「把四季列车切换到冬夜」或「打开四季列车控制面板」。插件与管理器分别发布，单独安装插件可以使用下方配色功能。

## 先看配色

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

也可在解压目录执行 `codex plugin marketplace add .`，再执行第二条命令。请保留目录里的 `.agents` 和 `.codex-plugin`。重开会话后可以说「用四季列车插件预览夏林，给我桌面主题代码」。插件提供 `train-themes` 技能。无需外部服务。

## Codex CLI 高亮

用预览页下载喜欢的配色，或从 `assets/cli/` 复制 `.tmTheme` 文件到 `$CODEX_HOME/themes/`。默认位置是 `~/.codex/themes/`，Windows 上是 `$HOME\.codex\themes\`。启动 Codex，在 `/theme` 中选取。终端主题用于代码和差异高亮。移除时先换回原主题，删除对应的 `train-*.tmTheme`。插件可用 `codex plugin remove four-seasons-train@fourzkw` 移除。

参考 [Codex 外观设置](https://learn.chatgpt.com/docs/reference/settings)、[插件结构](https://developers.openai.com/plugins/build/plugins)、[终端主题](https://learn.chatgpt.com/docs/cli-customization) 和 [桌面主题格式说明](https://github.com/mcpso/awesome-codex-themes#app-codex-theme-v1-import-strings)。
