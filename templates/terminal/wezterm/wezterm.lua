-- Minimal WezTerm config for an agentic terminal workflow.
-- Apply: mkdir -p ~/.config/wezterm && cp wezterm/wezterm.lua ~/.config/wezterm/wezterm.lua
-- WezTerm hot-reloads this file on save.

local wezterm = require("wezterm")
local config = wezterm.config_builder()

config.font_size = 14.0
config.scrollback_lines = 50000          -- room for long agent logs
config.enable_scroll_bar = true
config.window_decorations = "RESIZE"
config.use_fancy_tab_bar = false
config.hide_tab_bar_if_only_one_tab = true

-- Launch straight into tmux so sessions persist across detach/attach.
config.default_prog = { "/bin/sh", "-lc", "tmux attach || tmux" }

return config
