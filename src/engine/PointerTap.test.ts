import { describe, expect, it } from 'vitest';
import { PointerTap } from './PointerTap';

describe('PointerTap', () => {
  it('recognizes short taps within threshold', () => {
    const tap = new PointerTap();
    tap.down(1, 100, 100, 8);
    tap.move(1, 103, 104);
    expect(tap.up(1, 103, 104)).toBe(true);
  });

  it('rejects drags exceeding threshold', () => {
    const tap = new PointerTap();
    tap.down(1, 100, 100, 8);
    tap.move(1, 125, 100);
    expect(tap.up(1, 100, 100)).toBe(false);
  });

  it('rejects multitouch gestures and cancelled pointers', () => {
    const tap = new PointerTap();
    tap.down(1, 10, 10, 12);
    tap.down(2, 50, 50, 12);
    expect(tap.up(2, 50, 50)).toBe(false);
    expect(tap.up(1, 10, 10)).toBe(false);

    tap.down(3, 10, 10, 8);
    tap.cancel(3);
    expect(tap.up(3, 10, 10)).toBe(false);
  });
});
