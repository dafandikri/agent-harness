-- Minimal, dependency-free Neovim starting point for a keyboard-centric workflow.
-- Apply: mkdir -p ~/.config/nvim && cp nvim/init.lua ~/.config/nvim/init.lua
-- Extend with your plugin manager of choice (lazy.nvim, etc.) and a fuzzy finder (fzf/telescope).

vim.g.mapleader = " "

local o = vim.opt
o.number = true
o.relativenumber = true          -- fast vertical motions
o.expandtab = true
o.shiftwidth = 2
o.tabstop = 2
o.smartindent = true
o.ignorecase = true
o.smartcase = true
o.termguicolors = true
o.scrolloff = 8
o.clipboard = "unnamedplus"      -- share yanks with the system clipboard

-- Quick saves / quits keep you in flow while reviewing agent diffs.
vim.keymap.set("n", "<leader>w", ":w<CR>")
vim.keymap.set("n", "<leader>q", ":q<CR>")

-- TODO: add a fuzzy finder (telescope.nvim or fzf-lua) for file/grep navigation.
