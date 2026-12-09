'use strict';
const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const run=promisify(execFile);
const windows=String.raw`$ErrorActionPreference = 'Stop'
Add-Type @'
using System;
using System.Runtime.InteropServices;
public class VpNative {
[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
[DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
}
'@
`;
async function ps(script){const {stdout}=await run('powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(windows+script,'utf16le').toString('base64')],{timeout:9000,windowsHide:true});return stdout.trim();}
async function osa(script){const {stdout}=await run('/usr/bin/osascript',['-e',script],{timeout:9000});return stdout.trim();}
async function capture(platform=process.platform){if(platform==='win32'){const v=await ps('$h=[VpNative]::GetForegroundWindow(); [uint32]$p=0; [void][VpNative]::GetWindowThreadProcessId($h,[ref]$p); Write-Output "$($h.ToInt64()):$p"');if(!/^\d+:\d+$/.test(v)||v.startsWith('0:'))throw Error('No target window');return v;}if(platform==='darwin'){const v=await osa('tell application "System Events" to get unix id of first application process whose frontmost is true');if(!/^\d+$/.test(v))throw Error('No target application');return v;}throw Error('Native insertion is supported on Windows and macOS only.');}
async function paste(target,platform=process.platform,restoreFocus=true){if(platform==='win32'&&/^\d+:\d+$/.test(target)){const [h,p]=target.split(':');await ps(`$h=[IntPtr]${h}; [uint32]$p=0; if(-not [VpNative]::IsWindow($h)){throw 'Target closed'}; [void][VpNative]::GetWindowThreadProcessId($h,[ref]$p); if($p -ne ${p}){throw 'Target changed'}; ${restoreFocus?"[void][VpNative]::SetForegroundWindow($h); Start-Sleep -Milliseconds 250;":""} Add-Type -AssemblyName System.Windows.Forms; if([VpNative]::GetForegroundWindow() -ne $h){throw 'Focus changed'}; [System.Windows.Forms.SendKeys]::SendWait('^v')`);return;}if(platform==='darwin'&&/^\d+$/.test(target)){await osa(`tell application "System Events"\nset matches to every application process whose unix id is ${target}\nif (count of matches) is not 1 then error "Target closed"\n${restoreFocus?'set frontmost of item 1 of matches to true\ndelay 0.25\n':''}if (unix id of first application process whose frontmost is true) is not ${target} then error "Focus changed"\nkeystroke "v" using command down\nend tell`);return;}throw Error('Invalid or unsupported target');}
module.exports={capture,paste};
