# 四季列车 · DeepSeek Harness

在终端执行 `dsh plugin --profile desktop add ./dsh-plugin-four-seasons-train-1.0.0.tgz` 后重启 DSH。浏览器版请把 `desktop` 换成 `web`。如果在解压后的源码仓库里操作，先执行 `node build.mjs --dsh`，再用 `dsh plugin --profile web add ./out/dsh`。

点击右侧列车图标切换季节、循环、浓度和速度。使用「显示背景」可以临时关闭。若已启用其他全屏背景插件，建议只启用一个背景。

主题偏好保存在当前浏览器的本地存储。背景运行在静音的隔离框架中。卸载时执行 `dsh plugin --profile desktop remove dsh-plugin-four-seasons-train` 并重启，使用网页端时同样替换为 `web`。
