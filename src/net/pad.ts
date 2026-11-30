// One controller's state, shared by phone controllers and Bluetooth/USB gamepads.
// Button numbers follow the browser's "standard" gamepad layout, so a DualShock, an Xbox pad and the phone all read the same.
export const B = { X: 0, O: 1, SQ: 2, TRI: 3, L1: 4, R1: 5, L2: 6, R2: 7, SELECT: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 } as const;

export interface PadState { b: number; lx: number; ly: number; rx: number; ry: number; } // b: bit n = button n held; y is +down like the Gamepad API

export const emptyPad = (): PadState => ({ b: 0, lx: 0, ly: 0, rx: 0, ry: 0 });
export const held = (p: PadState, n: number) => (p.b & (1 << n)) !== 0;
