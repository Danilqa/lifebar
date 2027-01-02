# AGENTS.md

`lifebar` is a terminal command for macOS and Linux that shows the machine's vitals and the usage of the Claude and Codex plans. In a terminal it stays open and updates; otherwise, and with `--once`, it prints once.

## Commands

```bash
pnpm install
pnpm cli         # the command from source
pnpm build       # dist/cli.js; bin/lifebar.js runs it once the sources are gone
pnpm validate    # format check, lint, knip, typecheck and tests
```

Exact versions only: `pnpm-workspace.yaml` sets `saveExact`. pnpm 11 and Node 24. The package has no runtime dependencies. `npm pack` builds first, through `prepack`. `.github/workflows/ci.yml` runs each check of `pnpm validate` on every PR and on `main`, and installs and runs the packed command.

## Structure

Every kind of file has one home and one name. There is no catch-all folder for code that merely appears together.

```
bin/lifebar.js           The command: src/cli.ts through tsx in a checkout, dist/cli.js when installed.
media/                   The pictures of the README.
src/
  cli.ts                 The entry: parses the arguments, opens the live view or prints once.
  once.ts                Prints the lines in their order and ends.
  readings.ts            All the readings of the machine: their order, how often, their lines.
  installed.ts           Finds which of claude and codex are installed.
  config.ts              Where Claude Code keeps its state file and the ChatGPT app its codex.
  mocks.ts               The sandbox the tests run the command in, with a terminal or without.
  live/                  The view that stays open.
    types.ts             What it shows at a moment.
    view.ts              The loops: a frame, the readings, the usage of each tool.
    track-usage.ts       When a tool is looked at, refreshed and left alone after failures.
    lines.ts             The text of the view, open and closed, and what a low terminal leaves out.
    heartbeat.ts         The animation, a pure function of the beats so far.
    stage.ts             Takes the terminal and gives it back, on every way out and on Ctrl-Z.
  machine/               The first line.
    types.ts             Its types.
    cpu.ts  memory.ts  disk.ts
                         One reading each.
    vitals.ts            These readings together.
    vitals-line.ts       The text of the line.
  power/                 The second line: the battery, and whether the Mac is kept awake.
    types.ts             Its types.
    macos.ts  linux.ts   The reading on each system.
    power.ts             The one of this system.
    power-line.ts        The text of the line.
    mocks.ts             Reports of pmset for the tests.
  processes/             Top CPU and Top RAM, under all other lines.
    types.ts             Their types.
    name.ts              The name a process is grouped by.
    macos.ts  linux.ts   The processes and their memory on each system.
    groups.ts            The three names with the most CPU or memory.
    meter.ts             Compares each look at the processes with an earlier one.
    top-lines.ts         The text of the two sections.
    mocks.ts             Processes, and reports of ps and top, for the tests.
  usage/                 What the Claude and Codex lines share.
    types.ts             The usage of a tool and where it comes from.
    windows.ts           The name of a window and when it has reset.
    freshness.ts         When the numbers are too old.
    usage-line.ts        The text of a line, with the age of old numbers.
    mocks.ts             make* builders of the tests.
  claude/                The next line, when claude is installed.
    schemas.ts           The parse functions of Claude Code's state file.
    storage.ts           Reads the saved usage when the file has changed.
    refresh.ts           Has Claude Code update its state file.
    source.ts            Both as the source of the line.
    mocks.ts             The state file of the tests.
  codex/                 The line after it, when codex is installed.
    types.ts             Its types.
    schemas.ts           The parse functions of what codex app-server prints.
    live-usage.ts        Asks codex app-server for the usage.
    source.ts            It as the source of the line.
    mocks.ts             The answers and the script of the fake codex.
  utils/                 Code that knows no business, a file per topic.
    pty.py               Runs a command in a pseudo-terminal for the tests.
    mocks.ts             The fake commands and the fake terminal of the tests.
```

Every `.ts` file of `src`, tests aside, stays at 200 lines or fewer (`max-lines`).

### Where a new thing goes

- A new reading of the first line gets its file in `machine/`, a field in `Vitals` and a part in `vitals-line.ts`. A new line gets a folder, a field in `Readings` and its turn in `readings.ts`.
- A rule or a label of a concept goes in that concept's folder, in the file named after it.
- A helper that knows no business goes in `utils/`, in the file of its topic. A new topic gets a new file, never a catch-all.
- A new folder or root file of `src` goes into `LAYERS` of `eslint.config.js` first, on the level it stands on. ESLint fails on a file that `LAYERS` does not place.

## Architecture

Bottom to top: a file imports its own folder and the levels before it, never another folder of its own level or a later one. Every import inside `src` is a relative path.

```
utils/ → config.ts → usage/ → machine/, power/, processes/, claude/, codex/ → readings.ts, installed.ts, mocks.ts → once.ts, live/ → cli.ts
```

- Claude Code's state file holds account details and its shape is undocumented. Only `schemas.ts` reads it, only the `cachedUsageUtilization` field, and nothing else of it is printed or kept. No code reads a login token, or any file of Codex.
- A tool is installed when its command is an executable file on `PATH`, or, for codex on macOS, in the ChatGPT app. A settings folder alone does not count. The command that was found is the one that is started.
- A usage window is named by its length, never by its place in the answer.
- `os.freemem()` is used on Linux only. On macOS it counts only untouched pages, so cached files would look like used memory: `memory.ts` counts what Activity Monitor calls "Memory Used".
- The readings run one after another, and the CPU is measured only between them, so that `ps` and `top` do not raise it. Processes lifebar started itself are left out of both sections.
- The CPU of a process is its CPU time over the last three steps between looks, never `%cpu` of `ps`, an old average. A process that has ended no longer counts.
- The memory of a process is what Activity Monitor shows: `top` prints it, `ps` does not. One run of `top` takes almost half a second of CPU, so it runs once a minute. On Linux it is the anonymous and the swapped memory.
- The name of a process comes from a stranger: `dropControlCharacters` cleans it, in `pmset` too, and `getProcessName` keeps its arguments and its path off the screen.
- claude and codex run at the same time, after the first readings, each through `runInProcessGroup`. It ends with the whole process group stopped and the temporary folder removed, on Ctrl-C too.
- Claude Code saves its usage a second or more after it starts, then reads its old sessions for up to half a minute: a refresh ends when the numbers land, not when claude exits. It saves nothing while the saved numbers are under a minute old.
- The live view redraws only its own rows, each frame in one write. Between frames the cursor waits on the first of them, so a resize that reflows the rows cannot misplace it.
- Everything that ends or stops the live view goes through `stage.ts`, which shows the cursor again and leaves raw mode.
- Mocks are imported only from `*.test.ts` and other mocks.

## Code style

- File names are kebab-case. Object types are interfaces. No enums, no inline type literals and no type assertions. ESLint enforces these.
- A function that returns a boolean is named `check<…>`, type guards too. Its result goes into an `is…` or `has…` variable.
- Absence is `null`.
- Tests sit next to their code as `*.test.ts` and run on node:test through tsx. They never start the real `claude` or `codex`: the sandbox of `src/mocks.ts` gives the command its own `PATH`, `HOME`, settings folders, `TMPDIR`, battery and processes, and hides `/Applications`. Its pseudo-terminal needs `python3`, 3.9 or newer.
- `pnpm knip` fails on a file nothing loads, an export nothing imports and a dependency nothing uses. An export used only in its own file loses its `export`.
- A comment stays only when removing it is risky: without it, someone changing the code would likely break it in a way no type, lint rule or test catches, or would lose a fact the code cannot show. A kept comment is one `//` line stating that risk. Everything else is deleted: what the code does, JSDoc, history, TODOs and commented-out code. Lint fails every block comment. Before a change is done, list the comments it added and delete each one that fails this test.
