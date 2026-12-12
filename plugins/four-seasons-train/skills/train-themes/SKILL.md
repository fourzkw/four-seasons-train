---
name: train-themes
description: Open the 四季列车 (Four Seasons Train) app in Codex, explain the panel's season, cloud, speed and whistle controls, or preview and import the named collection's desktop and CLI palettes.
---

# 四季列车主题

Resolve assets relative to this file. Spring (春樱) is light. Summer (夏林), autumn (秋日) and winter (冬夜) are dark. Default to autumn for an unspecified preview.

## Four Seasons Train in Codex

For a request to open the train or its controls, call the plugin's `open_train` tool once with `{}`. The same app has a global sidebar entry and a conversation panel entry titled 四季列车. In a desktop client, the [direct link](codex://plugins/four-seasons-train@fourzkw/app/open_train) opens the global entry. If the tool and link are unavailable, provide the local `assets/panel.html` link for an offline preview. Do not launch a separate app or local HTTP server for this.

Animation and controls are local to each panel. Users can select a season, set 四季循环 to 固定, 无感 or 破壁, adjust the sliders, or press H to hide and restore the controls. Press and hold 鸣笛, the locomotive, or W to sound the whistle. The tool opens a panel, it does not change another panel's settings or the surrounding chat. Give the relevant control location for requests to change these parameters. Never report a change based only on opening the tool.

The optional Windows tray program is a separate legacy overlay. Do not start it to open the Codex panel. Only use the [Windows guide](https://github.com/fourzkw/four-seasons-train/blob/main/docs/WINDOWS.md) for requests explicitly about the Windows tray program.

## Color palettes

- For a visual preview, give the user a link to the local `assets/index.html`. Its moving train is self-contained. They can select a season and copy its theme string.
- For Codex Desktop, read the matching `assets/desktop/<season>.txt`, where season is spring, summer, autumn or winter. Return the unmodified single line in a code block. In Settings → Appearance, select the matching light or dark variant, then Import theme and paste that line. The moving wallpaper runs in the preview. Desktop imports the colors. Do not claim an import happened merely because a string was generated.
- If the user requests CLI installation, copy the requested `assets/cli/train-<season>.tmTheme` files into the `themes` subdirectory of CODEX_HOME, defaulting to `~/.codex/themes`. Preserve unrelated files. If a different file already has that name, use a free filename and report it. Verify copied content and explain how to select the theme with `/theme`.
