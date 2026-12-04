# Serena CLI cheatsheet (human-run; mirrors MCP tools)

```bash
# register explicitly (writes .serena/ into repo — avoid for PR-clean trees)
serena project create [--language python --language typescript] [--index] [dir]

# seed memory_maintenance without the once-per-conversation MCP onboarding tool
serena memories initialize

# referential integrity of mem: refs (run from project root)
serena memories check

# one-time LSP symbol pre-cache (auto-updates after; ~3 min per 2k files)
serena project index

# inspect
serena memories list  # plus read/write/rename/delete mirrors
```

Config: `~/.serena/serena_config.yml` (global), `~/.serena/projects/<name>/`
(project.yml, memories/, cache/). Memories also directly editable as Markdown.
