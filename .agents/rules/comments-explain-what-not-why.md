# Comments explain what, not why

JSDoc and inline comments say briefly **what** a thing does. They are not a
place to record reasoning, justifications, trade-off analysis, or the history
of a change.

Do not write:

- Why one implementation was chosen over another
- What the code used to do, or that it was "fixed"
- Narratives about how a change came about, or what it replaced
- Multi-paragraph explanations of a function's design

```ts
// No — reasoning left behind for the reader
/**
 * Destroys `client` once it stops being the active one.
 *
 * The destroy is deferred by a tick because React StrictMode mounts effects as
 * setup → cleanup → setup. Destroying synchronously in the cleanup would tear
 * down the very client the still-mounted tree is using...
 */
```

```ts
// Yes — what it does, stated briefly
/**
 * Destroys `client` once it stops being the active one.
 * Deferred by a tick so a StrictMode remount reuses it.
 */
```

**Why:** a reader landing in the file needs to know what the code does now.
Design rationale and change history are noise to them, and they age badly —
the reasoning belongs in the commit message or the PR description.

**How to apply:** write the one or two lines that describe behaviour, then
stop. If a non-obvious constraint genuinely needs recording, state it as a
fact about the code, not as an argument. Most functions need no comment at
all. This applies to source, tests, and docs alike.
