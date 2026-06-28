# Terminal Environment (opt-in)

Staged here by `harness init --terminal`. These are the terminal-native pieces of the
workflow. They are intentionally separate from the agent layer so the core stays portable
across machines. Apply the parts you want.

| Tool | Config | What it gives you |
|---|---|---|
| WezTerm | `wezterm/wezterm.lua` → `~/.config/wezterm/` | GPU terminal, lua config, hot-reload |
| tmux | `tmux/tmux.conf` → `~/.tmux.conf` | Persistent sessions, panes. Required by firstmate. |
| Neovim | `nvim/` → `~/.config/nvim/` | Keyboard-centric editor with fuzzy find |
| OpenSuperWhisper | see `voice/README.md` | Local voice-to-text (macOS) |

Nothing here is auto-applied. Copy a file into place only after reading it.
