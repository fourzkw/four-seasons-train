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
| Codex | [codex-themes.zip](https://github.com/fourzkw/four-seasons-train/releases/latest/download/codex-themes.zip) | 可从仓库安装插件，或解压查看动态预览，复制桌面主题、下载终端高亮。[操作指南](docs/CODEX.md) |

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

### Codex

```sh
codex plugin marketplace add fourzkw/four-seasons-train
codex plugin add four-seasons-train@fourzkw
```

在新会话中试试「用四季列车插件给我冬夜配色」。插件附春樱、夏林、秋日、冬夜四套主题。动态列车在离线选色页中运行，桌面端通过「设置 → 外观」导入配色，CLI 用 `/theme` 选择高亮。

![四季列车主题选择器](docs/previews/codex.jpg)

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
| `python scripts/package.py` | `release/`，生成全部可分发文件和 SHA-256 校验表，需 Python 3.10+ |

代码边界、测试方法、版本更新流程见 [项目结构](docs/ARCHITECTURE.md)。另有 [4K 演示录制说明](qa/录制说明.md)。

## 许可与音乐

原创代码及项目原创资源采用 [MIT](LICENSE)。五首第三方配乐由 Kistol 和 Yoiyami 提供，保留各自的 [CC0 声明、原名、来源和处理说明](src/music/CREDITS.md)。各平台名称用于指明兼容对象，本项目由 fourzkw 独立维护。
