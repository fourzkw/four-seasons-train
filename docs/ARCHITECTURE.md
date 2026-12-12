# 项目结构

所有版本使用同一套场景和列车时钟。演示录制、手机布局、桌面壁纸和主题工具各自控制显示方式。

```text
src/
  scene.js               时钟、换季、镜头、渲染预算
  sky.js / fallback.js   WebGL 云层、Canvas 2D 回退
  railway.js             桥梁、列车与蒸汽
  accents.js / crossing.js  季节动效与破壁动画
  display.js / ui.js     横屏布局、参数面板及交互
  music.js / sound.js    音乐播放器、环境声与鸣笛
  music/                 录音资源和原始授权来源
platforms/
  bilibili/              仅 B 站容器使用的 Toy SDK 接入
  douyin/                天空滑动换季与单曲界面
  shared/                无工具栏背景页、消息与参数适配
  wallpaper/             网页壁纸属性和宿主事件
  dsh/                   模块入口、背景生命周期、设置与侧栏面板、环境声和样式
  codex/                 侧栏应用、主题色板及离线选色器源码
  windows/               WPF 托盘管理器、WebView2 图层、控制面板和自测
plugins/four-seasons-train/  可直接安装的 Codex 插件和技能
.agents/plugins/         Codex 插件市场清单
scripts/                 内联打包、主题生成、检查与分发归档
publish/                 图标与 B 站封面
qa/                      离线验证、录制与镜头脚本
docs/                    安装、维护说明和实测截图
```

## 修改入口

- 改景色、运动或破壁时，先修改 `src/`。页面通过 `window.express` 控制参数、切换、暂停和截图。只有录制脚本请求原生 4K 绘图缓冲区。
- 互动版由 `src/index.html` 组合。B 站加载六首本地音轨，在匹配的容器里请求横屏。抖音版移除 Toy 桥接和五首扩展音轨，把原版 MP3 内联。构建脚本设定 512 KiB 的项目体积预算，以便及时发现意外引入的大资源。
- 背景版由 `platforms/shared/background.html` 组合。壁纸直接接收宿主回调。DSH 与主题预览使用只允许脚本运行的沙盒 iframe，父页面发送场景选项，子页面只回传季节名。DSH 没有新增服务端路由。优先保留弹窗、编辑器和输入框的原生底色。
- 明暗配色和代码高亮映射维护在 `platforms/codex/palettes.json`。修改后执行 `node build.mjs --codex`。为支持从 Git 仓库直接安装，生成的技能资源和图标一并提交。其他编译产物在本地生成或通过 Releases 分发。

## 验证

```sh
node build.mjs --all
node scripts/check.mjs
python -m pip install playwright pillow
python qa/verify.py
python qa/platforms.py
python qa/scene-resize.py
```

浏览器回归测试需要本机 Google Chrome。第一组覆盖可移植版、模拟 Toy 容器、触控、音乐、四季循环、破壁和 WebGL 丢失回退。第二组覆盖离线滑动换季、Wallpaper Engine 属性回调与暂停、Codex 预览和 DSH 挂载及清理。第三组检查窗口缩放前后的实际画面，包括重复调整尺寸和暂停时改变画幅，确保重绘前不会出现黑帧。浏览器模拟不能替代各宿主的终端验收。

## DeepSeek Harness 设置与右侧边栏

`platforms/dsh/client.js` 通过 `settings.section` 注册设置左栏入口。宿主提供 `sidebarRightTabs` 时，插件还会在右侧边栏的「新标签页」中注册「四季列车」。每个面板有独立的表单和当前分组，同一窗口共享一份偏好和一个场景。更改参数会同步刷新所有面板，「恢复本页默认」仅重置操作所在的分组。

关闭面板时保留场景。关闭「显示背景」时移除场景并停用声音。`platforms/dsh/theme.css` 仅在列车显示期间隐藏「壁纸引擎」的壁纸层。`platforms/dsh/audio.js` 在用户开启「车轮与风声」时创建音频上下文。音量随偏好保存，声音开关不写入本地存储。

运行 `node build.mjs --dsh` 生成 `out/dsh/`。验收时确认主界面没有悬浮按钮，在设置和右侧边栏之间交叉测试换季、暂停和分组重置。重启后检查声音默认关闭。若同时启用了「壁纸引擎」，再切换「显示背景」，确认原壁纸和列车交替显示。

## Codex 侧栏应用

`platforms/codex/panel.html` 和 `panel.js` 仅提供控制项。运行 `node build.mjs --codex` 更新插件中的面板。插件根目录的 `.mcp.json` 让 Codex 从插件目录启动 `node ./mcp/server.mjs`。服务通过标准输入输出提供 [全局和会话入口](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md#global-entrypoint)，分别使用 `train_home` 和 `open_train`。两个入口使用不同的版本化资源地址，避免复用 1.2.0 的旧页面。

控件通过 `get_train_background` 和 `set_train_background` 查询或更新参数。`mcp/overlay.mjs` 检查 Windows 安装记录，按用户开关启动固定路径的 `FourSeasonsTrain.exe --overlay`。这个模式不创建管理窗口或托盘图标。插件写入 `overlay/settings.json`，绘图进程更新 `overlay/status.json`。两者用 revision 关联请求与状态。绘图进程随聊天窗口退出，不依赖控制面板持续打开。单实例互斥量防止多个会话创建重复图层。

运行 `node qa/codex-mcp.mjs` 检查协议协商、入口、工具、资源及退出。运行 `python qa/platforms.py` 检查窄屏、场景交互和禁用存储的沙盒。发布前还应在本地 Codex 检查两个入口的发现和页面读取。

## Windows 沉浸主题

运行 `.\scripts\build-windows.ps1`。构建使用 Node.js、.NET SDK、.NET Framework 4.8 目标包和锁定版本的 WebView2 SDK。前端从共享场景生成两个本地页面，作为资源内嵌在程序中。独立的透明窗口只调整自身位置和样式，按宿主客户区尺寸对齐。只允许载入内嵌页面。面板与图层分别接收参数和暂停通知，单实例通过当前 Windows 会话中的命名事件接收命令。

在 Windows 图形桌面可执行下列检查，临时窗口的演示图只包含测试内容。测试会检查图层定位、鼠标穿透、最小化、暂停、控制面板和换季，结果在指定工作目录的 `test-results` 中。未打开 Codex 也可运行。

```powershell
$dir = New-Item -ItemType Directory -Path qa/review/native -Force
$test = Start-Process -FilePath (Resolve-Path out/windows/FourSeasonsTrain.exe).Path -WorkingDirectory $dir.FullName -ArgumentList '--self-test' -WindowStyle Hidden -Wait -PassThru
if ($test.ExitCode) { throw 'Windows self-test failed' }
Get-Content qa/review/native/test-results/checks.txt
```

## 发布

1. 同步根目录、Codex 插件、MCP 服务和页面握手中的版本号。DSH 包和 Windows 管理器保留各自的版本。运行 `python scripts/package.py` 可生成跨平台文件，在 Windows 上运行 `python scripts/package.py --windows` 可生成含 Windows 管理器的完整发布包。
2. 复测 `release/` 下的压缩包并核对 `SHA256SUMS.txt`。仅发布清单内产物，避免将个人配置、调试日志或渲染视频打入包中。
3. GitHub Release 与各平台审核分别进行。B 站更新使用 `dist/` 的单独预览流程，抖音使用 `out/douyin/`，壁纸导入时保持 `project.json` 和页面相邻。

接口参考 [DSH 客户端模块](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/client/modules/README.md)、[Wallpaper Engine 用户属性](https://docs.wallpaperengine.io/en/web/customization/properties.html)、[Codex 插件清单](https://developers.openai.com/plugins/build/plugins)。
