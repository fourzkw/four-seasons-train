# 四季列车 · Four Seasons Train

一列蒸汽火车穿过云海。春天有落樱，夏天有风筝，秋天是暮色和飞鸟，冬天能看见极光。列车、云层、光照和季节过渡都在本地实时绘制。

[在哔哩哔哩体验](https://www.bilibili.com/toy/four-seasons-train/index.html)　·　[下载离线单文件](https://github.com/fourzkw/four-seasons-train/releases/latest/download/four-seasons-train.html)　·　[全部版本](https://github.com/fourzkw/four-seasons-train/releases/latest)

![秋日云海中的蒸汽列车](docs/previews/train.jpg)

按住车头或 **W** 鸣笛，松开结束。点击季节可以破壁穿越，在场景参数里可改成无感过渡、开启四季循环，或调整云层起伏和风速。点击天空或按 **H** 收起界面。若浏览器限制自动播放，第一次点击后才会听到音乐。

## 下载与安装

| 版本 | 文件 | 怎样使用 |
| --- | --- | --- |
| [Bilibili Toy](https://www.bilibili.com/toy/four-seasons-train/index.html) | [bilibili-toy.zip](https://github.com/fourzkw/four-seasons-train/releases/latest/download/bilibili-toy.zip) | 浏览器版附 6 首配乐。创作者包解压后保留 `index.html` 和 `music/` 的相对位置。 |
| 抖音互动空间 | [douyin-space.zip](https://github.com/fourzkw/four-seasons-train/releases/latest/download/douyin-space.zip) | 解压后可离线打开 `index.html`，附 300 × 300 图标。在天空左右滑动换季。 |
| Wallpaper Engine | [wallpaper-engine.zip](https://github.com/fourzkw/four-seasons-train/releases/latest/download/wallpaper-engine.zip) | 将完整项目解压到 `wallpaper_engine/projects/myprojects/four-seasons-train/`，保留 `project.json` 在该目录第一层，在壁纸编辑器中打开项目。 |
| DeepSeek Harness | [DSH 插件包](https://github.com/fourzkw/four-seasons-train/releases/latest/download/dsh-plugin-four-seasons-train-1.0.0.tgz) | 用 `dsh plugin` 安装，点右侧列车按钮切换季节、透明度和速度。[安装与卸载](platforms/dsh/README.md) |
| Codex 侧栏应用 | [codex-themes.zip](https://github.com/fourzkw/four-seasons-train/releases/latest/download/codex-themes.zip) | 在 Codex 侧栏或对话面板打开动态列车，附桌面配色与终端高亮。[安装指南](docs/CODEX.md) |
| Windows x64 可选叠加层 | [four-seasons-windows.zip](https://github.com/fourzkw/four-seasons-train/releases/latest/download/four-seasons-windows.zip) | 独立托盘程序，在整个 Codex 窗口上叠加列车和云海。[安装与退出](docs/WINDOWS.md) |

发布包和校验值统一放在 [GitHub Releases](https://github.com/fourzkw/four-seasons-train/releases/latest)。上表中的创作者包可用于本地开发与导入。B 站有现成作品链接，其他平台的包没有提交到各自的商店或审核流程。

### 抖音互动空间

移动端优先横屏，在锁定方向的容器里自动旋转画面。轻量版只内置原版配乐，保留鸣笛、场景参数、音量和循环。提交时分别选取单文件和图标，实际入口与校验以当前创作工具为准。[社区的单文件提交示例](https://forum.trae.cn/t/topic/611536)

![抖音版春日云海与参数面板](docs/previews/douyin.jpg)

### Wallpaper Engine

默认静音、30 FPS、每季停留 60 秒。可选择固定季节、无感过渡或破壁，支持镜头、风速、云层和环境声调节。浏览器可直接预览 `index.html`，属性和暂停由 [Wallpaper Engine 的网页接口](https://docs.wallpaperengine.io/en/web/api/propertylistener.html) 提供。

![冬季动态壁纸](docs/previews/wallpaper.jpg)

### DeepSeek Harness

```sh
dsh plugin --profile desktop add ./dsh-plugin-four-seasons-train-1.0.0.tgz
```

安装后重启。使用网页端时将 `desktop` 改成 `web`。背景运行在静音隔离框架里，不需要另装 Wallpaper Engine。建议只开启一个全屏背景插件。

![在独立 DeepSeek Harness 测试环境中的主题面板](docs/previews/dsh.jpg)

### Codex 侧栏应用

在支持 [MCP Apps 入口](https://developers.openai.com/plugins/build/extensions) 的 Codex 桌面版中安装插件。需要 Node.js 20 或更高版本。

```sh
codex plugin marketplace add fourzkw/four-seasons-train
codex plugin add four-seasons-train@fourzkw
```

重新打开桌面客户端，在侧栏或「更多」中选择 **四季列车**。也可从对话面板打开，或在新会话发送「打开四季列车控制面板」。直接在面板选择春樱、夏林、秋日或冬夜，按住车头鸣笛，按 **H** 收起控制面板。

动态场景只在面板内绘制。Codex 管理一个本机 Node 子进程，负责提供入口、图标和页面，不需要启动托盘程序。配色和终端高亮仍可单独使用。[安装、升级与离线预览](docs/CODEX.md)

![Codex 插件的秋日场景和控制面板，离线页面预览](docs/previews/codex-panel.png)

### 可选的 Windows 叠加层

[下载 Windows 管理器](https://github.com/fourzkw/four-seasons-train/releases/latest/download/four-seasons-windows.zip)，完整解压后打开 `FourSeasonsTrain.exe`。左键点击托盘图标调整画面浓度、云层、车速和循环方式，右键可以直接换季或还原并退出。使用已有的 Codex 配色就能看到列车。

管理器把动画叠在 Codex 窗口上，点击和滚动都能穿过图层。为方便阅读，默认淡化文字和输入区域，图层仍会轻微影响文字对比度。切换到其他应用会暂停并隐藏。[安装、原理和卸载](docs/WINDOWS.md)

<img src="docs/previews/windows-panel.png" alt="管理器的冬夜控制面板" width="31%"> <img src="docs/previews/windows-sample.png" alt="用模拟文字窗口展示秋日的图层效果" width="66%">

左图为管理器，右图为模拟文字窗口的透明叠加测试。

## 从源码构建

需要 Node.js 20 或更高版本。运行时无需安装第三方前端依赖。

```sh
git clone https://github.com/fourzkw/four-seasons-train.git
cd four-seasons-train
node build.mjs --all
node scripts/check.mjs
```

| 命令 | 输出 |
| --- | --- |
| `node build.mjs` | 根目录 `四季列车.html`，兼容旧书签的 `云间列车.html` |
| `node build.mjs --toy` | `dist/`，独立音轨的 B 站包 |
| `node build.mjs --douyin` | `out/douyin/`，单文件和图标 |
| `node build.mjs --wallpaper` | `out/wallpaper/`，网页壁纸项目 |
| `node build.mjs --dsh` | `out/dsh/`，DSH 插件目录 |
| `node build.mjs --codex` | `plugins/four-seasons-train/`，可直接从 GitHub 安装 |
| `node build.mjs --windows` | `out/manager-web/`，Windows 场景、控制面板和图标 |
| `.\scripts\build-windows.ps1` | `out/windows/`，构建管理器，需 Windows、.NET SDK 和 .NET Framework 4.8 目标包 |
| `python scripts/package.py` | `release/`，生成跨平台发布包及 SHA-256，需 Python 3.10+。Windows 上加 `--windows` 会同时编译并打包管理器，需 PowerShell 7 |

代码边界、测试方法、版本更新流程见 [项目结构](docs/ARCHITECTURE.md)。另有 [4K 演示录制说明](qa/录制说明.md)。

## 许可与音乐

原创代码及项目原创资源采用 [MIT](LICENSE)。五首第三方配乐由 Kistol 和 Yoiyami 提供，保留各自的 [CC0 声明、原名、来源和处理说明](src/music/CREDITS.md)。各平台名称用于指明兼容对象，本项目由 fourzkw 独立维护。
