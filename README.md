<p align="center">
  <img src="media/logo.png" alt="hpbar" width="480">
</p>

See your machine's CPU, memory and disk, and how much of your Claude and Codex plans you have used, from the terminal.

<p align="center">
  <img src="media/screenshot.png" alt="A terminal with the output of hpbar: CPU, RAM and disk on the first line, weekly and 5-hour Claude usage on the second" width="640">
</p>

## Install

```bash
npm install -g hpbar
```

It runs on macOS and Linux with Node 24 or newer.

## Use

```bash
hpbar
```

Claude and Codex each get a line only if they are installed.

The Claude numbers come from the file where Claude Code saves them. If they are over a minute old, `hpbar` asks Claude Code to update them. `hpbar` asks Codex for its numbers on every run. Neither uses tokens, and `hpbar` never reads your logins.

## License

[MIT](LICENSE)
