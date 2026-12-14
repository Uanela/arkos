# Live docs live in `documentation/`

The current documentation site lives in `documentation/`. Never modify
`packages/docs` — it is a dead copy kept only for history.

**Why:** the docs were migrated to `documentation/`; changes made in
`packages/docs` are not published and silently diverge from the real docs.

**How to apply:** when a task asks for documentation updates, edit files under
`documentation/content/`. Do not edit, delete, or move anything in
`packages/docs` unless the maintainer explicitly asks for it.
