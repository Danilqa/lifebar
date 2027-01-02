import type { Process } from './types';

export const makeProcess = (process: Partial<Process> = {}): Process => ({
  pid: 100,
  parentPid: 1,
  name: 'node',
  cpuSeconds: 0,
  ...process,
});

export const PS_REPORT = `    1     0  90:02.31 /sbin/launchd
  349     1   0:00.09 endpointsecurityd
  534     1   1:34.39 Core Audio Driver (MSTeamsAudioDevice.driver)
  562     1 349:53.18 /usr/libexec/audiomxd
 2101     1  12:07.44 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome
 2133  2101   3:51.06 /Applications/Google Chrome.app/Contents/Frameworks/Google Chrome Framework.framework/Versions/143.0.7499.170/Helpers/Google Chrome Helper (Renderer).app/Contents/MacOS/Google Chrome Helper (Renderer)
11130 11124   0:00.42 -zsh
13806 13790   0:00.27 npm exec @playwright/mcp@latest
13808 13806   0:01.76 node
14975 11130  41:12.90 /opt/node/lib/node_modules/@anthropic-ai/claude-code/bin/claude.exe
15020 14975   0:03.11 claude
`;

export const TOP_REPORT = `Processes: 590 total, 4 running, 586 sleeping, 4526 threads 
2027/01/02 07:29:41
Load Avg: 3.50, 3.01, 2.94 
CPU usage: 11.71% user, 17.11% sys, 71.17% idle 
SharedLibs: 782M resident, 132M data, 750M linkedit.
MemRegions: 162535 total, 10G resident, 278M private, 2013M shared.
PhysMem: 27G used (3471M wired, 2666M compressor), 21G unused.
VM: 247T vsize, 6144M framework vsize, 357556(0) swapins, 745930(0) swapouts.
Networks: packets: 232760666/513G in, 218524291/457G out.
Disks: 97091543/1464G read, 80418271/1157G written.

PID    MEM  
15020  205M 
14975* 672M 
13808  131M-
13806  46M+ 
11130  3984K+
2133   248M 
2101   433M 
562*   12M  
1      22M  
0      0B   
`;
