---
name: train-themes
description: Open the 四季列车 (Four Seasons Train) controls, set the animated Windows chat background, change seasons, clouds or speed, or preview the collection's desktop and CLI palettes.
---

# 四季列车主题

Resolve assets relative to this file. Spring (春樱) is light. Summer (夏林), autumn (秋日) and winter (冬夜) are dark. Default to autumn for an unspecified preview.

## Four Seasons Train in Codex

Open the control panel by calling `open_train` once with `{}`. The separate [global entry](codex://plugins/four-seasons-train@fourzkw/app/train_home) is available through the desktop client's app navigation. The client controls visibility and pinning. A standalone copy of panel.html cannot operate the controls.

For a status request call `get_train_background`. For explicit changes call `set_train_background` with only the requested fields. Use `enabled` to start or close the Windows layer and `paused` to hold or resume it. Set `season` to spring, summer, autumn or winter. Use `loop` off to stay in one season, smooth to cycle gently, or gate for portal transitions. Use `manual` to select how manual changes animate. The panel itself only displays controls. It never renders a second scene. Changing the parameters of a disabled background does not enable it.

Use `fps` to set the foreground cap in whole frames per second from 8 to 60. New installations default to 60. A visible window without focus runs at up to 30 FPS. When diagnosing motion, distinguish the saved `settings.fps` from the current cap `effectiveFps` and the measured scene draw rate `drawFps`. The display compositor can present fewer frames. A null reading means the value is unavailable. Allow a few seconds for a new sample after changes.

Check the result before reporting success. If enabled and still starting, check status again after a short delay. An enabled renderer may wait for the ChatGPT desktop window to regain focus. Only describe the background as currently displayed when attached. This effect uses a mouse-transparent overlay over the window and slightly affects contrast. When unavailable, point to the [Windows component installation](https://github.com/fourzkw/four-seasons-train/blob/main/docs/CODEX.md). Do not start tray mode to operate the plugin.

## Color palettes

- For a visual preview, give the user a link to the local `assets/index.html`. Its moving train is self-contained. They can select a season and copy its theme string.
- For Codex Desktop, read the matching `assets/desktop/<season>.txt`, where season is spring, summer, autumn or winter. Return the unmodified single line in a code block. In Settings → Appearance, select the matching light or dark variant, then Import theme and paste that line. The moving wallpaper runs in the preview. Desktop imports the colors. Do not claim an import happened merely because a string was generated.
- If the user requests CLI installation, copy the requested `assets/cli/train-<season>.tmTheme` files into the `themes` subdirectory of CODEX_HOME, defaulting to `~/.codex/themes`. Preserve unrelated files. If a different file already has that name, use a free filename and report it. Verify copied content and explain how to select the theme with `/theme`.
