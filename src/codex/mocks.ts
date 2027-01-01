import { DAY_MS, MINUTE_MS } from '../utils/date-time';

export const LOGGED_OUT =
  '{"error":{"code":-32600,"message":"codex account authentication required"},"id":2}';

const inSeconds = (ms: number) => Math.floor((Date.now() + ms) / 1000);

export function makeAnswer(primaryPercent = 41, secondaryPercent = 12): string {
  return JSON.stringify({
    id: 2,
    result: {
      rateLimits: {
        limitId: 'codex',
        primary: {
          usedPercent: primaryPercent,
          windowDurationMins: 300,
          resetsAt: inSeconds(100 * MINUTE_MS),
        },
        secondary: {
          usedPercent: secondaryPercent,
          windowDurationMins: 10_080,
          resetsAt: inSeconds(3 * DAY_MS),
        },
      },
    },
  });
}

export const printMessage = (message: string) => `printf '%s\\n' '${message}'`;

export function makeCodexScript(sendAnswer: string): string {
  return [
    '[ "$*" = app-server ] || exit 64',
    'read -r line && printf "%s\\n" "$line" > requests',
    printMessage('{"method":"remoteControl/status/changed","params":{"id":1}}'),
    printMessage('{"id":1,"result":{"userAgent":"lifebar"}}'),
    'read -r line && printf "%s\\n" "$line" >> requests',
    'read -r line && printf "%s\\n" "$line" >> requests',
    printMessage('{"method":"account/updated","params":{"authMode":"chatgpt"}}'),
    sendAnswer,
    'cat > /dev/null',
    'echo closed >> requests',
  ].join('\n');
}
