<p align="center">
  <img src="media/logo.png" alt="hpbar" width="360">
</p>

See your machine's CPU, memory and disk, and how much of your Claude plan is used, from the terminal.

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

The Claude numbers come from the file where Claude Code saves them. If they are over a minute old, `hpbar` asks Claude Code to update them, which uses no tokens. It never reads your login token.

## License

[MIT](LICENSE)
