import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export type ComputerAction =
  | { type: 'move'; x: number; y: number }
  | { type: 'click'; x: number; y: number; button: 'left' | 'right' | 'middle' }
  | { type: 'scroll'; x: number; y: number; delta: number }
  | { type: 'type'; text: string }
  | { type: 'press'; key: string }
  | { type: 'drag'; fromX: number; fromY: number; toX: number; toY: number; button: 'left' | 'right' }
  | { type: 'hotkey'; keys: string[] };

export interface DisplayBounds { width: number; height: number; }

const MODIFIERS = new Set(['CTRL', 'ALT', 'SHIFT', 'WIN']);
const ALLOWED_KEYS: Record<string, number> = {
  ENTER: 0x0d, TAB: 0x09, ESC: 0x1b, BACKSPACE: 0x08, SPACE: 0x20,
  ARROWUP: 0x26, ARROWDOWN: 0x28, ARROWLEFT: 0x25, ARROWRIGHT: 0x27,
  HOME: 0x24, END: 0x23, PAGEUP: 0x21, PAGEDOWN: 0x22, DELETE: 0x2e
};
function keyCode(key: string): number | undefined {
  if (ALLOWED_KEYS[key] !== undefined) return ALLOWED_KEYS[key];
  if (/^[A-Z]$/.test(key) || /^[0-9]$/.test(key)) return key.charCodeAt(0);
  return undefined;
}

export function validateComputerAction(action: unknown, bounds: DisplayBounds): ComputerAction {
  if (!action || typeof action !== 'object') throw new Error('Invalid computer action.');
  const value = action as Record<string, unknown>;
  const coordinate = (field: string): number => {
    const number = value[field];
    if (!Number.isInteger(number) || (number as number) < 0) throw new Error('Screen coordinates must be non-negative integers.');
    return number as number;
  };

  switch (value.type) {
    case 'move': {
      const x = coordinate('x'), y = coordinate('y');
      if (x >= bounds.width || y >= bounds.height) throw new Error('Pointer coordinates are outside the primary display.');
      return { type: 'move', x, y };
    }
    case 'click': {
      const x = coordinate('x'), y = coordinate('y');
      if (x >= bounds.width || y >= bounds.height) throw new Error('Click coordinates are outside the primary display.');
      if (!['left', 'right', 'middle'].includes(String(value.button))) throw new Error('Unsupported mouse button.');
      return { type: 'click', x, y, button: value.button as 'left' | 'right' | 'middle' };
    }
    case 'scroll': {
      const x = coordinate('x'), y = coordinate('y');
      if (x >= bounds.width || y >= bounds.height) throw new Error('Scroll coordinates are outside the primary display.');
      if (!Number.isInteger(value.delta) || Math.abs(value.delta as number) > 1200 || value.delta === 0) throw new Error('Scroll delta must be between -1200 and 1200.');
      return { type: 'scroll', x, y, delta: value.delta as number };
    }
    case 'type':
      if (typeof value.text !== 'string' || value.text.length === 0 || value.text.length > 1000) throw new Error('Text input must contain between 1 and 1000 characters.');
      return { type: 'type', text: value.text };
    case 'press': {
      const key = String(value.key || '').toUpperCase();
      if (keyCode(key) === undefined) throw new Error('That keyboard key is not permitted.');
      return { type: 'press', key };
    }
    case 'drag': {
      const fromX = coordinate('fromX'), fromY = coordinate('fromY'), toX = coordinate('toX'), toY = coordinate('toY');
      if ([fromX, toX].some(x => x >= bounds.width) || [fromY, toY].some(y => y >= bounds.height)) throw new Error('Drag coordinates are outside the primary display.');
      if (!['left', 'right'].includes(String(value.button))) throw new Error('Drag supports left or right mouse buttons.');
      return { type: 'drag', fromX, fromY, toX, toY, button: value.button as 'left' | 'right' };
    }
    case 'hotkey': {
      if (!Array.isArray(value.keys) || value.keys.length < 2 || value.keys.length > 4) throw new Error('A shortcut must contain two to four keys.');
      const keys = value.keys.map(key => String(key).toUpperCase());
      const mainKey = keys[keys.length - 1];
      if (keys.slice(0, -1).some(key => !MODIFIERS.has(key)) || keyCode(mainKey) === undefined || new Set(keys).size !== keys.length) throw new Error('Use one supported key with one or more CTRL, ALT, SHIFT or WIN modifiers.');
      return { type: 'hotkey', keys };
    }
    default:
      throw new Error('Unsupported computer action.');
  }
}

const WIN32_HELPER = String.raw`
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

public static class HeyVexInput {
  [StructLayout(LayoutKind.Sequential)]
  private struct KEYBDINPUT { public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
  [StructLayout(LayoutKind.Sequential)]
  private struct MOUSEINPUT { public int dx; public int dy; public uint mouseData; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
  [StructLayout(LayoutKind.Explicit, Size = 32)]
  private struct INPUTUNION { [FieldOffset(0)] public KEYBDINPUT ki; [FieldOffset(0)] public MOUSEINPUT mi; }
  [StructLayout(LayoutKind.Sequential)]
  private struct INPUT { public uint type; public INPUTUNION U; }

  [DllImport("user32.dll", SetLastError = true)]
  private static extern uint SendInput(uint count, INPUT[] inputs, int size);
  [DllImport("user32.dll", SetLastError = true)]
  private static extern bool SetCursorPos(int x, int y);

  private static void Send(INPUT[] inputs) {
    uint sent = SendInput((uint)inputs.Length, inputs, Marshal.SizeOf(typeof(INPUT)));
    if (sent != inputs.Length) throw new Exception("Windows rejected one or more input events.");
  }

  public static void Move(int x, int y) {
    if (!SetCursorPos(x, y)) throw new Exception("Windows could not move the pointer.");
  }

  public static void Click(string button) {
    uint down, up;
    switch (button) {
      case "left": down = 0x0002; up = 0x0004; break;
      case "right": down = 0x0008; up = 0x0010; break;
      case "middle": down = 0x0020; up = 0x0040; break;
      default: throw new Exception("Unsupported mouse button.");
    }
    INPUT[] inputs = new INPUT[2];
    inputs[0].type = 0; inputs[0].U.mi = new MOUSEINPUT { dwFlags = down };
    inputs[1].type = 0; inputs[1].U.mi = new MOUSEINPUT { dwFlags = up };
    Send(inputs);
  }

  public static void Drag(int fromX, int fromY, int toX, int toY, string button) {
    uint down = button == "right" ? 0x0008u : 0x0002u;
    uint up = button == "right" ? 0x0010u : 0x0004u;
    if (!SetCursorPos(fromX, fromY)) throw new Exception("Windows could not move to the drag start.");
    INPUT[] press = new INPUT[1]; press[0].type = 0; press[0].U.mi = new MOUSEINPUT { dwFlags = down }; Send(press);
    System.Threading.Thread.Sleep(80);
    if (!SetCursorPos(toX, toY)) throw new Exception("Windows could not move to the drag destination.");
    System.Threading.Thread.Sleep(80);
    INPUT[] release = new INPUT[1]; release[0].type = 0; release[0].U.mi = new MOUSEINPUT { dwFlags = up }; Send(release);
  }

  public static void Hotkey(string[] keys) {
    Dictionary<string, ushort> modifiers = new Dictionary<string, ushort> { { "CTRL", 0x11 }, { "ALT", 0x12 }, { "SHIFT", 0x10 }, { "WIN", 0x5B } };
    Dictionary<string, ushort> named = new Dictionary<string, ushort> { { "ENTER",13 },{"TAB",9},{"ESC",27},{"BACKSPACE",8},{"SPACE",32},{"ARROWUP",38},{"ARROWDOWN",40},{"ARROWLEFT",37},{"ARROWRIGHT",39},{"HOME",36},{"END",35},{"PAGEUP",33},{"PAGEDOWN",34},{"DELETE",46} };
    List<INPUT> inputs = new List<INPUT>();
    for (int i=0;i<keys.Length-1;i++) inputs.Add(new INPUT { type=1, U=new INPUTUNION { ki=new KEYBDINPUT { wVk=modifiers[keys[i]] } } });
    string main = keys[keys.Length-1];
    ushort vk = named.ContainsKey(main) ? named[main] : (ushort)main[0];
    inputs.Add(new INPUT { type=1, U=new INPUTUNION { ki=new KEYBDINPUT { wVk=vk } } });
    inputs.Add(new INPUT { type=1, U=new INPUTUNION { ki=new KEYBDINPUT { wVk=vk, dwFlags=0x0002 } } });
    for (int i=keys.Length-2;i>=0;i--) inputs.Add(new INPUT { type=1, U=new INPUTUNION { ki=new KEYBDINPUT { wVk=modifiers[keys[i]], dwFlags=0x0002 } } });
    Send(inputs.ToArray());
  }

  public static void Scroll(int delta) {
    INPUT[] inputs = new INPUT[1];
    inputs[0].type = 0; inputs[0].U.mi = new MOUSEINPUT { mouseData = unchecked((uint)delta), dwFlags = 0x0800 };
    Send(inputs);
  }

  public static void TypeText(string text) {
    List<INPUT> inputs = new List<INPUT>();
    foreach (char character in text) {
      inputs.Add(new INPUT { type = 1, U = new INPUTUNION { ki = new KEYBDINPUT { wScan = character, dwFlags = 0x0004 } } });
      inputs.Add(new INPUT { type = 1, U = new INPUTUNION { ki = new KEYBDINPUT { wScan = character, dwFlags = 0x0006 } } });
    }
    Send(inputs.ToArray());
  }

  public static void Press(ushort virtualKey) {
    INPUT[] inputs = new INPUT[2];
    inputs[0].type = 1; inputs[0].U.ki = new KEYBDINPUT { wVk = virtualKey };
    inputs[1].type = 1; inputs[1].U.ki = new KEYBDINPUT { wVk = virtualKey, dwFlags = 0x0002 };
    Send(inputs);
  }
}
`;

function makePowerShellScript(action: ComputerAction): string {
  const payload = Buffer.from(JSON.stringify(action), 'utf8').toString('base64');
  return String.raw`$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
${WIN32_HELPER}
'@
$bytes = [Convert]::FromBase64String('${payload}')
$action = [Text.Encoding]::UTF8.GetString($bytes) | ConvertFrom-Json
switch ($action.type) {
  'move' { [HeyVexInput]::Move([int]$action.x, [int]$action.y) }
  'click' {
    [HeyVexInput]::Move([int]$action.x, [int]$action.y)
    [HeyVexInput]::Click([string]$action.button)
  }
  'scroll' {
    [HeyVexInput]::Move([int]$action.x, [int]$action.y)
    [HeyVexInput]::Scroll([int]$action.delta)
  }
  'type' { [HeyVexInput]::TypeText([string]$action.text) }
  'drag' { [HeyVexInput]::Drag([int]$action.fromX, [int]$action.fromY, [int]$action.toX, [int]$action.toY, [string]$action.button) }
  'hotkey' { [HeyVexInput]::Hotkey([string[]]$action.keys) }
  'press' {
    $keys = @{
      ENTER=13; TAB=9; ESC=27; BACKSPACE=8; SPACE=32;
      ARROWUP=38; ARROWDOWN=40; ARROWLEFT=37; ARROWRIGHT=39;
      HOME=36; END=35; PAGEUP=33; PAGEDOWN=34; DELETE=46
    }
    $key = [string]$action.key
    if ($key.Length -eq 1 -and $key -match '[A-Z0-9]') { [HeyVexInput]::Press([uint16][char]$key) } else { [HeyVexInput]::Press([uint16]$keys[$key]) }
  }
}
[Console]::WriteLine('{"ok":true}')
`;
}

export async function executeWindowsAction(action: ComputerAction): Promise<{ ok: true }> {
  if (process.platform !== 'win32') throw new Error('Computer control is currently supported on Windows only.');
  await execFileAsync('powershell.exe', [
    '-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command',
    makePowerShellScript(action)
  ], { windowsHide: true, timeout: 8000, maxBuffer: 1024 * 1024 });
  return { ok: true };
}
