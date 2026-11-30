// The move table: every attack both fighters share, with distinct reach,
// speed, damage and recovery, so each one is a real choice. Frames are counted
// in 1/60 s steps. `range` is the reach of the strike from the attacker's front
// edge; `height` is where it lands (mid hits a standing or crouching foe,
// high is ducked under by a crouch block, low must be blocked low).

export const MOVE_JAB = 'jab';
export const MOVE_KICK = 'kick';
export const MOVE_SWEEP = 'sweep';
export const MOVE_UPPERCUT = 'uppercut';
export const MOVE_FIREBALL = 'fireball';
export const MOVE_DASH = 'dash';

export const MOVES = {
  [MOVE_JAB]: {
    label: 'Quick Jab', startup: 4, active: 3, recovery: 9,
    range: 82, damage: 5, hitstun: 11, blockstun: 7,
    knockback: 70, height: 'mid', hitstop: 3, shake: 2, meter: 9,
  },
  [MOVE_KICK]: {
    label: 'Lantern Kick', startup: 8, active: 4, recovery: 15,
    range: 122, damage: 9, hitstun: 15, blockstun: 10,
    knockback: 150, height: 'mid', hitstop: 5, shake: 4, meter: 11,
  },
  [MOVE_SWEEP]: {
    label: 'Tail Sweep', startup: 12, active: 4, recovery: 21,
    range: 138, damage: 12, hitstun: 19, blockstun: 12,
    knockback: 230, height: 'low', hitstop: 6, shake: 5, meter: 13, knockdown: true,
  },
  [MOVE_UPPERCUT]: {
    label: 'Ember Uppercut', startup: 10, active: 5, recovery: 24,
    range: 92, damage: 12, hitstun: 22, blockstun: 13,
    knockback: 280, height: 'high', hitstop: 8, shake: 8, meter: 15, launch: true,
  },
  [MOVE_DASH]: {
    label: 'Ember Dash', startup: 11, active: 4, recovery: 16,
    range: 170, damage: 8, hitstun: 14, blockstun: 9,
    knockback: 180, height: 'mid', hitstop: 5, shake: 4, meter: 10, lunge: 540,
  },
  [MOVE_FIREBALL]: {
    label: 'Ember Toss', startup: 14, active: 1, recovery: 25,
    range: 0, damage: 10, hitstun: 16, blockstun: 11,
    knockback: 120, height: 'mid', hitstop: 5, shake: 4, meter: 0,
    cost: 50, projectileSpeed: 470,
  },
};

/** The keys that start each move, per player, shown on the title screen. */
export const MOVE_KEYS = {
  0: { [MOVE_JAB]: 'KeyF', [MOVE_KICK]: 'KeyG', [MOVE_SWEEP]: 'KeyH', [MOVE_UPPERCUT]: 'KeyT', [MOVE_FIREBALL]: 'KeyJ', [MOVE_DASH]: 'KeyK' },
  1: { [MOVE_JAB]: 'Comma', [MOVE_KICK]: 'Period', [MOVE_SWEEP]: 'Slash', [MOVE_UPPERCUT]: 'KeyM', [MOVE_FIREBALL]: 'KeyN', [MOVE_DASH]: 'KeyB' },
};

export const MOVE_KEY_LABELS = {
  0: { [MOVE_JAB]: 'F', [MOVE_KICK]: 'G', [MOVE_SWEEP]: 'H', [MOVE_UPPERCUT]: 'T', [MOVE_FIREBALL]: 'J', [MOVE_DASH]: 'K' },
  1: { [MOVE_JAB]: ',', [MOVE_KICK]: '.', [MOVE_SWEEP]: '/', [MOVE_UPPERCUT]: 'M', [MOVE_FIREBALL]: 'N', [MOVE_DASH]: 'B' },
};
