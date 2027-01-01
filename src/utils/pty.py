import fcntl
import json
import os
import pty
import select
import signal
import struct
import sys
import termios

columns, rows, *command = sys.argv[1:]


def resize(terminal, columns, rows):
    fcntl.ioctl(terminal, termios.TIOCSWINSZ, struct.pack("HHHH", int(rows), int(columns), 0, 0))


ready, go = os.pipe()
child, terminal = pty.fork()
if child == 0:
    os.close(go)
    os.read(ready, 1)
    os.execvp(command[0], command)
resize(terminal, columns, rows)
os.write(go, b"1")

waiting = b""
sources = [terminal, sys.stdin.fileno()]
while True:
    readable, _, _ = select.select(sources, [], [])
    if terminal in readable:
        try:
            output = os.read(terminal, 65536)
        except OSError:
            output = b""
        if not output:
            break
        os.write(sys.stdout.fileno(), output)
    elif readable:
        data = os.read(sys.stdin.fileno(), 65536)
        if not data:
            sources.remove(sys.stdin.fileno())
            os.kill(child, signal.SIGKILL)
        *lines, waiting = (waiting + data).split(b"\n")
        for action, *values in map(json.loads, lines):
            if action == "type":
                os.write(terminal, values[0].encode())
            elif action == "resize":
                resize(terminal, *values)
            elif action == "signal":
                os.kill(child, getattr(signal, values[0]))

status = os.waitstatus_to_exitcode(os.waitpid(child, 0)[1])
sys.exit(status if status >= 0 else 128 - status)
