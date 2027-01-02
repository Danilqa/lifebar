<p align="center">
  <img src="media/logo.png" alt="lifebar" width="96">
</p>

See your machine's CPU, memory and disk, and how much of your Claude and Codex plans you have used, from the terminal.

<p align="center">
  <img src="media/screenshot.png" alt="A terminal with the output of lifebar: CPU, RAM and disk on the first line, weekly and 5-hour Claude usage on the second, then a small beating heart and the hint Press Enter to close" width="640">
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

It stays open and updates every second. Press Enter to close it, or run `lifebar --once` to print once.

It also shows the battery, whether your Mac is kept awake, and the programs that use the most CPU and memory.

Claude and Codex each get a line only if they are installed.

The Claude numbers come from the file where Claude Code saves them. If they are old, `lifebar` asks Claude Code to update them. It asks Codex directly. While it is open, it asks again every two minutes. None of this uses tokens, and `lifebar` never reads your logins.

## License

[MIT](LICENSE)
