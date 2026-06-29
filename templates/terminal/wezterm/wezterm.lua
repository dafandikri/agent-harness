-- WezTerm config for an agentic terminal workflow.
-- Apply: mkdir -p ~/.config/wezterm && cp wezterm/wezterm.lua ~/.config/wezterm/wezterm.lua
-- WezTerm hot-reloads this file on save.
--
-- Theme: dark + colorful base (Catppuccin Mocha) with a blue (#4C8DFF) accent,
-- transparent w/ macOS blur.
--
-- Hierarchy:  PROJECT (workspace) → TABS → PANES
--   Cmd     = project + tab management (macOS-native layer)
--   Ctrl+a  = pane management (tmux muscle memory; mirror in tmux/tmux.conf)

local wezterm = require("wezterm")
local act = wezterm.action
local config = wezterm.config_builder()

local ACCENT = "#4C8DFF"

-- ── Appearance ──────────────────────────────────────────────
config.color_scheme = "Catppuccin Mocha"          -- dark, colorful ANSI base
config.font_size = 14.0
config.window_background_opacity = 0.75            -- Liquid Glass: more see-through
config.macos_window_background_blur = 80            -- Liquid Glass: heavy frosted blur
config.inactive_pane_hsb = { saturation = 0.9, brightness = 0.65 }  -- depth between panes
config.window_decorations = "TITLE | RESIZE"        -- close / minimize / zoom buttons
config.window_padding = { left = 8, right = 8, top = 8, bottom = 6 }
config.scrollback_lines = 50000
config.enable_scroll_bar = true
config.use_fancy_tab_bar = false
config.tab_bar_at_bottom = true
config.hide_tab_bar_if_only_one_tab = false         -- keep tabs visible (the hierarchy)
config.show_tab_index_in_tab_bar = true

config.colors = {
  cursor_bg = ACCENT,
  cursor_border = ACCENT,
  cursor_fg = "#11111b",
  split = ACCENT,                                  -- active pane divider
  selection_bg = "#33415e",
  tab_bar = {
    background = "#11111b",
    active_tab = { bg_color = ACCENT, fg_color = "#11111b" },
    inactive_tab = { bg_color = "#181825", fg_color = "#9399b2" },
    inactive_tab_hover = { bg_color = "#313244", fg_color = "#cdd6f4" },
    new_tab = { bg_color = "#181825", fg_color = "#6c7086" },
    new_tab_hover = { bg_color = "#313244", fg_color = "#cdd6f4" },
  },
}

-- Right status: show the active PROJECT (workspace) + any active mode
wezterm.on("update-right-status", function(window, _pane)
  local ws = window:active_workspace()
  local tbl = window:active_key_table()
  local txt = "  project: " .. ws .. "  "
  if tbl then txt = "  [" .. tbl .. "]" .. txt end
  window:set_right_status(txt)
end)

-- Native multiplexing is the daily driver. tmux on demand (Cmd+Shift+T / LEADER+t).
-- To always boot into tmux instead, uncomment:
-- config.default_prog = { "/bin/sh", "-lc", "tmux attach || tmux" }

-- ── Leader (pane layer) ─────────────────────────────────────
config.leader = { key = "a", mods = "CTRL", timeout_milliseconds = 1000 }

-- Shortcut help (LEADER+/ or Cmd+/) — pages keys-help.txt in a new tab; q closes it
local help_action = act.SpawnCommandInNewTab {
  args = { "/bin/sh", "-lc", "less -R '" .. wezterm.config_dir .. "/keys-help.txt'" },
}

config.keys = {
  { key = "/", mods = "LEADER", action = help_action },
  { key = "/", mods = "CMD",    action = help_action },
  -- yazi file manager: runs the shell `y` function in this pane (fuzzy nav + cd on quit)
  { key = "y", mods = "LEADER", action = act.SendString "y\n" },
  -- class: Cmd → PROJECTS (workspaces)
  { key = "n", mods = "CMD", action = act.PromptInputLine {
      description = wezterm.format {
        { Attribute = { Intensity = "Bold" } },
        { Foreground = { AnsiColor = "Fuchsia" } },
        { Text = "New project (workspace) name:" },
      },
      action = wezterm.action_callback(function(window, pane, line)
        if line and line ~= "" then
          window:perform_action(act.SwitchToWorkspace { name = line }, pane)
        end
      end),
  } },
  { key = "p", mods = "CMD",       action = act.ShowLauncherArgs { flags = "FUZZY|WORKSPACES" } },
  { key = "]", mods = "CMD|SHIFT", action = act.SwitchWorkspaceRelative(1) },
  { key = "[", mods = "CMD|SHIFT", action = act.SwitchWorkspaceRelative(-1) },

  -- class: Cmd → TABS
  { key = "t", mods = "CMD", action = act.SpawnTab "CurrentPaneDomain" },
  { key = "w", mods = "CMD", action = act.CloseCurrentTab { confirm = true } },
  { key = "]", mods = "CMD", action = act.ActivateTabRelative(1) },
  { key = "[", mods = "CMD", action = act.ActivateTabRelative(-1) },

  -- window
  { key = "Enter", mods = "CMD",       action = act.ToggleFullScreen },
  { key = "t",     mods = "CMD|SHIFT", action = act.SpawnCommandInNewTab { args = { "/bin/sh", "-lc", "tmux attach || tmux" } } },

  -- class: Leader → PANES (tmux muscle memory)
  { key = "a", mods = "LEADER|CTRL",  action = act.SendKey { key = "a", mods = "CTRL" } },
  { key = "|", mods = "LEADER|SHIFT", action = act.SplitHorizontal { domain = "CurrentPaneDomain" } },
  { key = "-", mods = "LEADER",       action = act.SplitVertical   { domain = "CurrentPaneDomain" } },
  { key = "h", mods = "LEADER",       action = act.ActivatePaneDirection "Left" },
  { key = "j", mods = "LEADER",       action = act.ActivatePaneDirection "Down" },
  { key = "k", mods = "LEADER",       action = act.ActivatePaneDirection "Up" },
  { key = "l", mods = "LEADER",       action = act.ActivatePaneDirection "Right" },
  { key = "x", mods = "LEADER",       action = act.CloseCurrentPane { confirm = true } },
  { key = "z", mods = "LEADER",       action = act.TogglePaneZoomState },
  { key = "[", mods = "LEADER",       action = act.ActivateCopyMode },
  { key = "r", mods = "LEADER",       action = act.ActivateKeyTable { name = "resize_pane", one_shot = false } },
  { key = "f", mods = "LEADER",       action = act.ToggleFullScreen },
  { key = "b", mods = "LEADER",       action = act.EmitEvent "toggle-opacity" },
  { key = "R", mods = "LEADER|SHIFT", action = act.ReloadConfiguration },
  { key = "c", mods = "LEADER",       action = act.SpawnTab "CurrentPaneDomain" },
  { key = "n", mods = "LEADER",       action = act.ActivateTabRelative(1) },
  { key = "p", mods = "LEADER",       action = act.ActivateTabRelative(-1) },
}

-- Cmd + 1..9 jumps to tab N
for i = 1, 9 do
  table.insert(config.keys, { key = tostring(i), mods = "CMD", action = act.ActivateTab(i - 1) })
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

wezterm.on("toggle-opacity", function(window, _pane)
  local o = window:get_config_overrides() or {}
  if o.window_background_opacity == nil then o.window_background_opacity = 1.0 else o.window_background_opacity = nil end
  window:set_config_overrides(o)
end)

return config
