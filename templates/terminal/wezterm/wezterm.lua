-- WezTerm config for an agentic terminal workflow.
-- Apply: mkdir -p ~/.config/wezterm && cp wezterm/wezterm.lua ~/.config/wezterm/wezterm.lua
-- WezTerm hot-reloads this file on save.
--
-- Dark + colorful (Catppuccin Mocha), transparent w/ macOS blur, and cmux/tmux-style
-- leader keybindings driving WezTerm's NATIVE multiplexing.

local wezterm = require("wezterm")
local act = wezterm.action
local config = wezterm.config_builder()

-- ── Appearance ──────────────────────────────────────────────
config.color_scheme = "Catppuccin Mocha"      -- dark base, vibrant accents
config.font_size = 14.0
config.window_background_opacity = 0.85        -- transparency (0 = clear, 1 = opaque)
config.macos_window_background_blur = 30        -- blur behind the transparency (macOS)
config.window_decorations = "RESIZE"
config.window_padding = { left = 8, right = 8, top = 8, bottom = 6 }
config.scrollback_lines = 50000                 -- room for long agent logs
config.enable_scroll_bar = true
config.use_fancy_tab_bar = false
config.tab_bar_at_bottom = true
config.hide_tab_bar_if_only_one_tab = true

-- WezTerm's native multiplexing is the daily driver (cmux-like). tmux stays available
-- on demand via LEADER+t (persistent sessions / firstmate). To instead always boot
-- straight into tmux, uncomment the next line:
-- config.default_prog = { "/bin/sh", "-lc", "tmux attach || tmux" }

-- ── Keybindings: CTRL+a leader (tmux/cmux muscle memory) ─────
config.leader = { key = "a", mods = "CTRL", timeout_milliseconds = 1000 }
config.keys = {
  -- CTRL+a CTRL+a sends a literal CTRL+a (start-of-line, or to a nested tmux)
  { key = "a", mods = "LEADER|CTRL", action = act.SendKey { key = "a", mods = "CTRL" } },

  -- splits (new pane keeps current dir) — | and - mirror the tmux.conf
  { key = "|", mods = "LEADER|SHIFT", action = act.SplitHorizontal { domain = "CurrentPaneDomain" } },
  { key = "-", mods = "LEADER",       action = act.SplitVertical   { domain = "CurrentPaneDomain" } },

  -- pane navigation (vim hjkl)
  { key = "h", mods = "LEADER", action = act.ActivatePaneDirection "Left" },
  { key = "j", mods = "LEADER", action = act.ActivatePaneDirection "Down" },
  { key = "k", mods = "LEADER", action = act.ActivatePaneDirection "Up" },
  { key = "l", mods = "LEADER", action = act.ActivatePaneDirection "Right" },

  -- pane management
  { key = "x", mods = "LEADER", action = act.CloseCurrentPane { confirm = true } },
  { key = "z", mods = "LEADER", action = act.TogglePaneZoomState },
  { key = "[", mods = "LEADER", action = act.ActivateCopyMode },

  -- tabs (cmux/tmux "windows")
  { key = "c", mods = "LEADER", action = act.SpawnTab "CurrentPaneDomain" },
  { key = "n", mods = "LEADER", action = act.ActivateTabRelative(1) },
  { key = "p", mods = "LEADER", action = act.ActivateTabRelative(-1) },

  -- resize mode: LEADER+r, then hjkl/arrows; Esc or Enter exits
  { key = "r", mods = "LEADER", action = act.ActivateKeyTable { name = "resize_pane", one_shot = false } },

  -- tmux on demand (persistence + firstmate)
  { key = "t", mods = "LEADER", action = act.SpawnCommandInNewTab { args = { "/bin/sh", "-lc", "tmux attach || tmux" } } },

  -- toggle transparency live
  { key = "b", mods = "LEADER", action = act.EmitEvent "toggle-opacity" },

  -- reload config
  { key = "R", mods = "LEADER|SHIFT", action = act.ReloadConfiguration },
}

-- LEADER + 1..9 jumps to tab N
for i = 1, 9 do
  table.insert(config.keys, { key = tostring(i), mods = "LEADER", action = act.ActivateTab(i - 1) })
end

config.key_tables = {
  resize_pane = {
    { key = "h", action = act.AdjustPaneSize { "Left", 2 } },
    { key = "j", action = act.AdjustPaneSize { "Down", 2 } },
    { key = "k", action = act.AdjustPaneSize { "Up", 2 } },
    { key = "l", action = act.AdjustPaneSize { "Right", 2 } },
    { key = "LeftArrow",  action = act.AdjustPaneSize { "Left", 2 } },
    { key = "DownArrow",  action = act.AdjustPaneSize { "Down", 2 } },
    { key = "UpArrow",    action = act.AdjustPaneSize { "Up", 2 } },
    { key = "RightArrow", action = act.AdjustPaneSize { "Right", 2 } },
    { key = "Escape", action = "PopKeyTable" },
    { key = "Enter",  action = "PopKeyTable" },
  },
}

-- LEADER+b flips between the configured opacity and fully opaque
wezterm.on("toggle-opacity", function(window, _pane)
  local overrides = window:get_config_overrides() or {}
  if overrides.window_background_opacity == nil then
    overrides.window_background_opacity = 1.0
  else
    overrides.window_background_opacity = nil
  end
  window:set_config_overrides(overrides)
end)

return config
