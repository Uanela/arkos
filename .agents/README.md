# .agents

Agent data for this repository. `AGENTS.md` only points here; the actual
guidance lives in this folder.

## Rules

- [no-agent-attribution](./rules/no-agent-attribution.md) — never add agent
  attribution (co-author trailers, "generated with" footers) to commits, PRs,
  releases, or any other repo artifact.
- [comments-explain-what-not-why](./rules/comments-explain-what-not-why.md) —
  comments and JSDoc state what the code does, briefly; no reasoning,
  justifications, or change history.
- [docs-live-location](./rules/docs-live-location.md) — docs live in
  `documentation/`; `packages/docs` is dead and must not be modified.

## Skills

- [commit-from-diff](./skills/commit-from-diff.md) — generate `git add` and
  `git commit` commands from a unified diff.
