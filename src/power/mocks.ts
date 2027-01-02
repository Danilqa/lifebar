export const makeBatteryReport = (state = '100%; charged; 0:00', source = 'AC Power') =>
  `Now drawing from '${source}'
 -InternalBattery-0 (id=12345678)\t${state} remaining present: true
`;

export const NO_BATTERY_REPORT = "Now drawing from 'AC Power'\n";

const HOLDERS = 'sleep prevented by caffeinate, powerd, caffeinate, caffeinate';

export const makeSettingsReport = (sleepDisabled = ' SleepDisabled\t\t1\n', holders = HOLDERS) =>
  `System-wide power settings:
${sleepDisabled}Currently in use:
 standby              1
 Sleep On Power Button 1
 hibernatefile        /var/vm/sleepimage
 powernap             1
 networkoversleep     0
 disksleep            0
 sleep                0${holders === '' ? '' : ` (${holders})`}
 hibernatemode        3
 ttyskeepawake        1
 displaysleep         180
 tcpkeepalive         1
 powermode            2
 womp                 1
`;
