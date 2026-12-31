# AGENTS.md

`hpbar` is a terminal command for macOS and Linux that prints the machine's vitals and the usage of the Claude plan.

## Commands

```bash
pnpm install
pnpm cli         # the command from source
pnpm build       # dist/cli.js; bin/hpbar.js runs it once the sources are gone
pnpm validate    # format check, lint, knip, typecheck and tests
```

Exact versions only: `pnpm-workspace.yaml` sets `saveExact`. pnpm 11 and Node 24. The package has no runtime dependencies. `npm pack` builds first, through `prepack`. `.github/workflows/ci.yml` runs each check of `pnpm validate` on every PR and on `main`, and installs and runs the packed command.

## Structure

Every kind of file has one home and one name. There is no catch-all folder for code that merely appears together.

```
bin/hpbar.js             The command: src/cli.ts through tsx in a checkout, dist/cli.js when installed.
media/                   The pictures of the README.
src/
  cli.ts                 The entry: parses the arguments, prints the machine line and then the Claude line.
  config.ts              Where Claude Code keeps its state file, from the environment.
  machine/               The first line.
    types.ts             Its types.
    cpu.ts  memory.ts  disk.ts
                         One reading each.
    vitals.ts            All the readings together.
    vitals-line.ts       The text of the line.
  claude/                The second line.
    types.ts             Its types.
    schemas.ts           The parse functions of Claude Code's state file.
    storage.ts           Reads the saved usage.
    freshness.ts         When the saved usage is too old or a window has reset.
    refresh.ts           Has Claude Code update its state file.
    usage-line.ts        The text of the line.
    mocks.ts             make* builders and the fake claude command of the tests.
  utils/                 Code that knows no business, a file per topic.
```

Every `.ts` file of `src`, tests aside, stays at 200 lines or fewer (`max-lines`).

### Where a new thing goes

- A new reading of the machine gets its file in `machine/`, a field in `Vitals` and a part in `vitals-line.ts`.
- A rule or a label of a concept goes in that concept's folder, in the file named after it.
- A helper that knows no business goes in `utils/`, in the file of its topic. A new topic gets a new file, never a catch-all.
- A new folder or root file of `src` goes into `LAYERS` of `eslint.config.js` first, on the level it stands on. ESLint fails on a file that `LAYERS` does not place.

## Architecture

Bottom to top: a file imports its own folder and the levels before it, never another folder of its own level or a later one. Every import inside `src` is a relative path.

```
utils/ → config.ts → machine/, claude/ → cli.ts
```

- Claude Code's state file holds account details and its shape is undocumented. Only `schemas.ts` reads it, only the `cachedUsageUtilization` field, and nothing else of it is printed or kept. No code reads a login token.
- `os.freemem()` is used on Linux only. On macOS it counts only untouched pages, so cached files would look like used memory: `memory.ts` counts what Activity Monitor calls "Memory Used".
- A refresh ends with its process stopped and its temporary folder removed, on Ctrl-C too.
- Mocks are imported only from `*.test.ts`.

## Code style

- File names are kebab-case. Object types are interfaces. No enums, no inline type literals and no type assertions. ESLint enforces these.
- A function that returns a boolean is named `check<…>`, type guards too. Its result goes into an `is…` or `has…` variable.
- Absence is `null`.
- Tests sit next to their code as `*.test.ts` and run on node:test through tsx. They never start the real `claude`: `cli.test.ts` gives the command its own `PATH`, `CLAUDE_CONFIG_DIR` and `TMPDIR`.
- `pnpm knip` fails on a file nothing loads, an export nothing imports and a dependency nothing uses. An export used only in its own file loses its `export`.
- A comment stays only when removing it is risky: without it, someone changing the code would likely break it in a way no type, lint rule or test catches, or would lose a fact the code cannot show. A kept comment is one `//` line stating that risk. Everything else is deleted: what the code does, JSDoc, history, TODOs and commented-out code. Lint fails every block comment. Before a change is done, list the comments it added and delete each one that fails this test.
