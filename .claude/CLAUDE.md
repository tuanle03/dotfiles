@RTK.md

## Git worktrees

Create worktrees only inside the repo, at `<repo>/.claude/worktrees/<name>`. Never create sibling folders such as `../<repo>-<name>` next to the repo. Remove a worktree (and stop its dev servers) once its PR merges.
