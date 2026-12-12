---
name: train-themes
description: Enable, switch seasons, pause or close the 四季列车 (Four Seasons Train) immersive Windows companion. Also preview and import the named train collection's desktop colors or install its CLI syntax palettes.
---

# 四季列车主题

Resolve assets relative to this file. Spring (春樱) is light. Summer (夏林), autumn (秋日) and winter (冬夜) are dark. Default to autumn for an unspecified preview.

## Windows immersive mode

For requests about the moving train in the Codex window, use the installed companion at `%LOCALAPPDATA%\FourSeasonsTrain\app\FourSeasonsTrain.exe`. For an explicit control request, run it with exactly one documented argument. The default or `--show` opens the control panel. `--enable` and `--disable` turn the effect on and off. `--spring`, `--summer`, `--autumn` and `--winter` select a season and enable the layer. `--pause` and `--resume` control motion. `--quit` restores the window and exits. For cloud, loop, speed or strength adjustments, open the panel.

Check the executable exists before starting it. If absent, link to the [Windows release](https://github.com/fourzkw/four-seasons-train/releases/latest/download/four-seasons-windows.zip) and [setup guide](https://github.com/fourzkw/four-seasons-train/blob/main/docs/WINDOWS.md). This is a separate local app. Only install it when requested. A plain Codex plugin installation supplies this skill and color assets.

To verify a running instance use `--status` and read the refreshed `%LOCALAPPDATA%\FourSeasonsTrain\status.json`. When Codex loses focus the layer can be hidden. Report whether the layer is attached or waiting. For quit, verify the companion exited. The layer is rendered over the window, so opacity also affects foreground content.

## Color palettes

- For a visual preview, give the user a link to the local `assets/index.html`. Its moving train is self-contained. They can select a season and copy its theme string.
- For Codex Desktop, read the matching `assets/desktop/<season>.txt`, where season is spring, summer, autumn or winter. Return the unmodified single line in a code block. In Settings → Appearance, select the matching light or dark variant, then Import theme and paste that line. The moving wallpaper runs in the preview. Desktop imports the colors. Do not claim an import happened merely because a string was generated.
- If the user requests CLI installation, copy the requested `assets/cli/train-<season>.tmTheme` files into the `themes` subdirectory of CODEX_HOME, defaulting to `~/.codex/themes`. Preserve unrelated files. If a different file already has that name, use a free filename and report it. Verify copied content and explain how to select the theme with `/theme`.
