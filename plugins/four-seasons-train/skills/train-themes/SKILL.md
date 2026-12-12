---
name: train-themes
description: Preview and import 四季列车 (Four Seasons Train) color themes in Codex Desktop, or install its TextMate syntax palettes in the Codex CLI. Use for this named train theme collection.
---

# 四季列车主题

Resolve assets relative to this file. Spring (春樱) is light. Summer (夏林), autumn (秋日) and winter (冬夜) are dark. Default to autumn for an unspecified preview.

- For a visual preview, give the user a link to the local `assets/index.html`. Its moving train is self-contained. They can select a season and copy its theme string.
- For Codex Desktop, read the matching `assets/desktop/<season>.txt`, where season is spring, summer, autumn or winter. Return the unmodified single line in a code block. In Settings → Appearance, select the matching light or dark variant, then Import theme and paste that line. The moving wallpaper runs in the preview. Desktop imports the colors. Do not claim an import happened merely because a string was generated.
- If the user requests CLI installation, copy the requested `assets/cli/train-<season>.tmTheme` files into the `themes` subdirectory of CODEX_HOME, defaulting to `~/.codex/themes`. Preserve unrelated files. If a different file already has that name, use a free filename and report it. Verify copied content and explain how to select the theme with `/theme`.
