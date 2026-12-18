export type PlayerId = number;

export const Button = {
  Attack: 1 << 0,
  Dash: 1 << 1,
  Skill1: 1 << 2,
  Skill2: 1 << 3,
  Skill3: 1 << 4,
  Ultimate: 1 << 5,
} as const;

export type ButtonName = keyof typeof Button;

export const ALL_BUTTONS_MASK = 0b111111;

export interface InputCommand {
  moveX: number;
  moveZ: number;
  aimX: number;
  aimZ: number;
  buttons: number;
  choice?: number;
}

export function emptyCommand(): InputCommand {
  return { moveX: 0, moveZ: 0, aimX: 0, aimZ: 0, buttons: 0, choice: 0 };
}

export function hasButton(buttons: number, button: number): boolean {
  return (buttons & button) !== 0;
}

function finiteOr0(v: number): number {
  return Number.isFinite(v) ? v : 0;
}

export function sanitizeCommand(cmd: InputCommand, out: InputCommand = emptyCommand()): InputCommand {
  let mx = finiteOr0(cmd.moveX);
  let mz = finiteOr0(cmd.moveZ);
  const mLen2 = mx * mx + mz * mz;
  if (mLen2 > 1) {
    const inv = 1 / Math.sqrt(mLen2);
    mx *= inv;
    mz *= inv;
  } else if (mLen2 < 1e-6) {
    mx = 0;
    mz = 0;
  }

  let ax = finiteOr0(cmd.aimX);
  let az = finiteOr0(cmd.aimZ);
  const aLen2 = ax * ax + az * az;
  if (aLen2 < 1e-8) {
    ax = 0;
    az = 0;
  } else {
    const inv = 1 / Math.sqrt(aLen2);
    ax *= inv;
    az *= inv;
  }

  out.moveX = mx;
  out.moveZ = mz;
  out.aimX = ax;
  out.aimZ = az;
  out.buttons = (cmd.buttons | 0) & ALL_BUTTONS_MASK;
  const choice = (cmd.choice ?? 0) | 0;
  out.choice = choice >= 1 && choice <= 3 ? choice : 0;
  return out;
}
