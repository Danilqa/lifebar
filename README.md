<p align="center">
  <img src="media/logo.png" alt="lifebar" width="480">
</p>

See your machine's CPU, memory and disk, and how much of your Claude and Codex plans you have used, from the terminal.

<p align="center">
  <img src="media/screenshot.png" alt="A terminal with the output of lifebar: CPU, RAM and disk on the first line, weekly and 5-hour Claude usage on the second" width="640">
</p>

## Install

```bash
npm install -g lifebar
```

It runs on macOS and Linux with Node 24 or newer.

## Use

```bash
lifebar
```

Claude and Codex each get a line only if they are installed.

The Claude numbers come from the file where Claude Code saves them. If they are over a minute old, `lifebar` asks Claude Code to update them. `lifebar` asks Codex for its numbers on every run. Neither uses tokens, and `lifebar` never reads your logins.

## License

[MIT](LICENSE)
