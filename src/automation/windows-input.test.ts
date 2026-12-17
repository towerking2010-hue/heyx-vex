import { describe, expect, it } from 'vitest';
import { validateComputerAction } from './windows-input';

const bounds = { width: 1920, height: 1080 };

describe('validateComputerAction', () => {
  it('accepts an in-bounds pointer move', () => {
    expect(validateComputerAction({ type: 'move', x: 400, y: 300 }, bounds)).toEqual({ type: 'move', x: 400, y: 300 });
  });

  it('rejects pointer coordinates outside the display', () => {
    expect(() => validateComputerAction({ type: 'click', x: 1920, y: 10, button: 'left' }, bounds)).toThrow(/outside the primary display/);
  });

  it('allows only supported mouse buttons', () => {
    expect(() => validateComputerAction({ type: 'click', x: 10, y: 10, button: 'xbutton' }, bounds)).toThrow(/Unsupported mouse button/);
  });

  it('limits text input length', () => {
    expect(() => validateComputerAction({ type: 'type', text: 'x'.repeat(1001) }, bounds)).toThrow(/between 1 and 1000/);
  });

  it('allows only a safe keyboard key list', () => {
    expect(validateComputerAction({ type: 'press', key: 'ENTER' }, bounds)).toEqual({ type: 'press', key: 'ENTER' });
    expect(() => validateComputerAction({ type: 'press', key: 'F12' }, bounds)).toThrow(/not permitted/);
  });

  it('bounds scroll magnitude', () => {
    expect(() => validateComputerAction({ type: 'scroll', x: 20, y: 20, delta: 5000 }, bounds)).toThrow(/Scroll delta/);
  });
});
