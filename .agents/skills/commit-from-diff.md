# Commit from diff

Source: https://github.com/Uanela/skills/blob/main/git/COMMIT-FROM-DIFF.md

I need you to generate git add and git commit commands from a unified diff. The diff shows changes across multiple files. Generate one `git add` and `git commit` command per logical change group, not one per file.

**Rules:**

- Group related changes together (same feature, same module, same purpose)
- **DO NOT be over-granular** — err on the side of fewer, larger commits rather than many tiny ones. If changes are part of the same feature or logical unit (even across different file types), group them together
- Use present tense, imperative style for commit messages (e.g., "fix:", "feat:", "refactor:", "test:", "chore:", "docs:")
- **Issue reference:** when the changes come from a GitHub issue, the commit subject MUST be prefixed with that issue number as `<type>(#<number>): message` (e.g. `fix(#295): handle prisma 7 error objects`)
- **Partial commits are allowed:** a commit does not have to include every changed file. Unrelated, out-of-scope, or local-only files may be left uncommitted or grouped into their own separate commit
- Keep messages under 72 characters for the subject line
- **No agent attribution:** never append a `Co-Authored-By:` trailer or any other agent signature — see [no-agent-attribution](../rules/no-agent-attribution.md)
- **Path handling:** Any path containing parentheses `(` or `)` MUST be wrapped in double quotes (e.g., `"apps/frontend/app/admin/(main)/file.ts"`)
- Order commits by dependency — if file A changes depend on file B changes, commit file B first
- Skip whitespace-only changes when grouping
- Do not include binary files unless explicitly changed
- **Output format:** Generate ONLY the git commands. Do not add commentary, explanations, or markdown formatting around the commands. Just output the raw bash commands, each on a new line.

**Examples of GOOD grouping (not over-granular):**

- All changes to a new feature (controller + service + routes + tests) → ONE commit
- All dependency updates across multiple package files → ONE commit
- Error handling system (base classes + middleware + helpers) → ONE commit

**Examples of BAD grouping (over-granular):**

- Splitting a new feature into separate commits for controller, service, and routes
- Creating separate commits for each utility function in a module
- Committing each file individually when they serve the same purpose

**Example output format:**

```
git add "path/to/file1.ts" "path/to/file2.ts"
git commit -m "feat(module): add feature description"

git add path/to/file3.ts
git commit -m "fix(module): correct something"
```

## When running as an agent

If you are an agent with shell access, **do not just print the commands — actually
run them.** Execute each generated `git add` / `git commit` pair with the shell so
the changes are really committed, then report the resulting commits (hashes and
messages). Still follow all the grouping rules above; the "output only the git
commands" rule is for when you are only generating text for a human.
