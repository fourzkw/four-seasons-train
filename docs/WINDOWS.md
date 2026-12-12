# 四季列车 · Windows 沉浸主题

打开 Codex，列车从云海中驶过。可用插件面板控制整个聊天窗口的动画，也可独立使用托盘程序。两种方式共用同一个绘图组件，保留原有配色。

[下载 Windows x64 压缩包](https://github.com/fourzkw/four-seasons-train/releases/latest/download/four-seasons-windows.zip) · [版本与 SHA-256](https://github.com/fourzkw/four-seasons-train/releases/latest) · [查看源码](https://github.com/fourzkw/four-seasons-train/tree/main/platforms/windows)

## 从 ChatGPT 或 Codex 面板控制

在 Windows x64 上安装 .NET Framework 4.8 和 [Microsoft Edge WebView2 运行时](https://developer.microsoft.com/microsoft-edge/webview2/)。下载并完整解压 1.3.2 或更高版本的 Windows 包，在解压目录的 PowerShell 里运行 `.\install.ps1`。发行包未做代码签名。请先关闭旧的背景或退出托盘管理器。

按 [Codex 安装说明](https://github.com/fourzkw/four-seasons-train/blob/main/docs/CODEX.md) 安装同版本插件并开启聊天背景。插件将自动启动绘图组件，不显示托盘图标和额外控制窗口。默认从秋日出发，画面浓度 26%。组件使用 `%LOCALAPPDATA%\FourSeasonsTrain\overlay` 保存插件设置、运行状态和 WebView2 缓存。首次安装时开关默认关闭。

关闭面板后图层保留，关闭背景开关会退出绘图组件。关闭所有 ChatGPT 窗口后，绘图组件会在几秒内退出。插件再次加载时会恢复之前保存的开关。

插件模式默认在前台以 60 FPS 为上限。另一块屏幕上的聊天窗口失去焦点且仍完整可见时，绘图组件自动限制到 30 FPS，保留更低的用户设置。窗口最小化或失去焦点并被遮挡时暂停。面板的帧率读数来自场景绘制计数，约每 1.5 秒采样一次，最终屏幕呈现还受系统合成和显示器刷新率影响。升级后可在「更多场景参数」中修改旧版保存的帧率上限。

## 单独使用托盘模式

1. 适用于 Windows x64 上的 Codex 桌面版。本机需要 .NET Framework 4.8 和 [Microsoft Edge WebView2 运行时](https://developer.microsoft.com/microsoft-edge/webview2/)。发行包未做代码签名。
2. 完整解压 `four-seasons-windows.zip`，保留 DLL 和 `runtimes` 子目录。直接打开 `FourSeasonsTrain.exe` 即可试用。
3. 若要安装到当前用户，先在托盘点「还原并退出」，再在解压目录打开 PowerShell，运行 `.\install.ps1`。此操作把文件复制到 `%LOCALAPPDATA%\FourSeasonsTrain\app` 并添加开始菜单快捷方式 **Four Seasons Train - Codex**。不需要管理员权限，不设置开机启动。
4. 从开始菜单打开管理器，在面板中开启主题，再切回 Codex。左键点击托盘列车图标可重新打开面板。右键可以直接切换季节、暂停或退出。

[管理器面板截图](https://github.com/fourzkw/four-seasons-train/blob/main/docs/previews/windows-panel.png) · [透明图层演示，使用模拟文字窗口](https://github.com/fourzkw/four-seasons-train/blob/main/docs/previews/windows-sample.png)

## 调整画面

- 初次运行采用秋日、24% 画面浓度、0.75 倍视角和 60 FPS 上限。全程静音，每季停留一分钟，自动无感过渡。手动切换和自动循环都可分别改为破壁。
- 想只看一季，选择「四季循环 → 固定」，再点春樱、夏林、秋日或冬夜。「暂停行驶」保留当前画面，「关闭主题」隐藏整个图层。
- 文字难读时降低画面浓度，保留「淡化文字区与输入区」。在「更多场景参数」里调整视角、垂直位置、风速、云层细节和帧率上限。设置在本机自动保存。
- 管理器使用独立透明窗口，把 WebGL 动画叠在 Codex 客户区上方。图层允许鼠标穿透，按相对高度淡化，仍会轻微改变文字的对比度。它不读取聊天内容、不修改 Codex 程序文件，也不需要调试端口。切到其他程序或最小化时隐藏图层并暂停场景。控制面板打开时可同时预览效果。
- 若只看到控制面板，确认主题开关已开、Codex 主窗口已还原并位于前台。Windows 的减少动画偏好会让场景保持静止。初次启动失败可查看 `%LOCALAPPDATA%\FourSeasonsTrain\error.log`。

## 托盘程序与 Codex 插件

插件模式和托盘模式互斥。切换到托盘模式之前，请先在插件中关闭聊天背景。切换回插件模式之前，请右键托盘图标选择「还原并退出」。下面的命令主要用于托盘模式。

也可以直接在 PowerShell 中控制。每次传一个参数，已运行时会通知同一个实例。

```powershell
$train = Join-Path $env:LOCALAPPDATA 'FourSeasonsTrain\app\FourSeasonsTrain.exe'
& $train --show
```

| 参数 | 效果 |
| --- | --- |
| `--show` | 打开面板，与双击程序相同 |
| `--enable`、`--disable` | 打开或隐藏主题 |
| `--spring`、`--summer`、`--autumn`、`--winter` | 启用主题并前往相应季节 |
| `--pause`、`--resume` | 暂停、继续 |
| `--status` | 让运行中的实例刷新 `%LOCALAPPDATA%\FourSeasonsTrain\status.json` |
| `--quit` | 移除图层，退出管理器 |

## 更新和卸载

点「还原并退出」即可让窗口恢复原貌。关闭面板的 × 只会把管理器收起到托盘。

更新前先退出，再解压新包并重新执行安装脚本。卸载时先退出，删除开始菜单的 **Four Seasons Train - Codex** 快捷方式和 `%LOCALAPPDATA%\FourSeasonsTrain\app`。如果无需保留设置和 WebView2 缓存，可一并删除此应用专用的 `%LOCALAPPDATA%\FourSeasonsTrain` 目录。使用便携版时还可以删除解压目录。Codex 配色、终端主题和插件独立管理。

项目代码采用 MIT 许可。随包附有 WebView2 SDK 的 `WebView2-LICENSE.txt` 和 `WebView2-NOTICE.txt`，其组件适用各自的条款。
