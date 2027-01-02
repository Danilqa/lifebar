<p align="center">
  <img src="media/logo.png" alt="lifebar" width="96">
</p>

Quickly check your remote machines. SSH in, type `lifebar`, and see how they are doing.

<p align="center">
  <img src="media/screenshot.png" alt="A terminal with lifebar open: CPU, RAM and disk, then the battery and whether the Mac stays awake, then weekly and 5-hour Claude usage, the three programs that use the most CPU and the three that use the most RAM, and the hint Press Enter to close" width="640">
</p>

- CPU, RAM and free disk space
- Battery, charger, and whether your Mac is kept awake
- Claude and Codex limits, without reading your logins
- The programs that use the most CPU and RAM

## Install

```bash
npm install -g lifebar
```

For macOS and Linux, with Node 24 or newer.

## Use

```bash
lifebar         # stays open, press Enter to close
lifebar --once  # prints once
```

## License

[MIT](LICENSE)
