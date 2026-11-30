// The fight itself, with no drawing and no browser in it: two fighters, their
// moves and hitboxes, projectiles, particles, the round timer and best-of-three
// rounds. step() advances one fixed 1/60 s frame and returns what happened as
// bit flags, so the caller can play sounds without the world knowing about them.

import { FIELD, FIGHTER, FIGHTERS, MOVES, PROJECTILE, ROUND_TIME_SECONDS, ROUNDS_TO_WIN, MAX_ROUNDS, STEP } from './config.js';

export const EVENT_JAB = 1;
export const EVENT_HEAVY = 2;
export const EVENT_SPECIAL = 4;
export const EVENT_HIT = 8;
export const EVENT_BLOCK = 16;
export const EVENT_JUMP = 32;
export const EVENT_KO = 64;
export const EVENT_ROUND = 128;
export const EVENT_MATCH = 256;
export const EVENT_BELL = 512;

const INTRO_FRAMES = 75;
const ROUND_END_FRAMES = 150;
const MATCH_END_FRAMES = 240;

const START_X = [440, 840];

function makeFighter(index) {
  return {
    def: FIGHTERS[index],
    index,
    x: START_X[index],
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing: index === 0 ? 1 : -1,
    hp: FIGHTER.maxHp,
    meter: 0,
    wins: 0,
    state: 'idle',
    stateT: 0,
    stun: 0,
    attackId: null,
    hasHit: false,
    onGround: true,
  };
}

function totalFrames(move) {
  return move.startup + move.active + move.recovery;
}

export function createWorld(random) {
  const state = {
    phase: 'intro',
    phaseT: 0,
    round: 1,
    timerFrames: ROUND_TIME_SECONDS * 60,
    fighters: [makeFighter(0), makeFighter(1)],
    projectiles: [],
    particles: [],
    shake: 0,
    hitstop: 0,
    slowmo: 0,
    winner: -1,
    matchWinner: -1,
    roundEndReason: '',
    seed: 0,
  };

  function resetPositions() {
    for (let i = 0; i < 2; i += 1) {
      const f = state.fighters[i];
      f.x = START_X[i];
      f.y = FIELD.groundY;
      f.vx = 0;
      f.vy = 0;
      f.facing = i === 0 ? 1 : -1;
      f.hp = FIGHTER.maxHp;
      f.state = 'idle';
      f.stateT = 0;
      f.attackId = null;
      f.hasHit = false;
      f.onGround = true;
    }
    state.projectiles.length = 0;
    state.timerFrames = ROUND_TIME_SECONDS * 60;
    state.winner = -1;
    state.roundEndReason = '';
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 120,
        life: 0.35 + random() * 0.25,
        age: 0,
        size: 3 + random() * 5,
        color,
      });
    }
  }

  function startAttack(fighter, moveId) {
    const move = MOVES[moveId];
    fighter.state = moveId;
    fighter.stateT = 0;
    fighter.attackId = moveId;
    fighter.hasHit = false;
    fighter.vx = 0;
    if (moveId === 'special') fighter.meter -= move.cost;
    return moveId === 'jab' ? EVENT_JAB : moveId === 'heavy' ? EVENT_HEAVY : EVENT_SPECIAL;
  }

  function spawnProjectile(fighter) {
    const def = fighter.def;
    state.projectiles.push({
      x: fighter.x + fighter.facing * (FIGHTER.width / 2 + 24),
      y: fighter.y - 96,
      vx: fighter.facing * PROJECTILE.speed,
      owner: fighter.index,
      damage: MOVES.special.damage,
      chip: MOVES.special.chip,
      hitstun: MOVES.special.hitstun,
      blockstun: MOVES.special.blockstun,
      knock: MOVES.special.knock,
      life: PROJECTILE.life,
      color: def.specialColor,
      kind: def.id,
    });
  }

  function isBlocking(defender, attacker) {
    if (defender.state !== 'block' || !defender.onGround) return false;
    // A block only works when the defender faces the attacker.
    return Math.sign(attacker.x - defender.x) === defender.facing;
  }

  function applyHit(attacker, defender, move, hitX, hitY) {
    let events = 0;
    if (isBlocking(defender, attacker)) {
      defender.hp = Math.max(0, defender.hp - move.chip);
      defender.state = 'hurt';
      defender.stateT = 0;
      defender.stun = move.blockstun;
      defender.attackId = null;
      defender.vx = attacker.facing * move.knock * 0.4;
      burst(hitX, hitY, '#bfe9ff', 8, 260);
      events |= EVENT_BLOCK;
    } else {
      defender.hp = Math.max(0, defender.hp - move.damage);
      defender.state = 'hurt';
      defender.stateT = 0;
      defender.stun = move.hitstun;
      defender.attackId = null;
      defender.vx = attacker.facing * move.knock;
      defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + move.meter * 0.5);
      burst(hitX, hitY, '#ffd23f', 12, 380);
      state.hitstop = move.damage >= 13 ? 5 : 3;
      if (move.damage >= 13) state.shake = 7;
      events |= EVENT_HIT;
    }
    attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + move.meter);
    if (defender.hp <= 0) {
      defender.state = 'ko';
      defender.stateT = 0;
      burst(defender.x, defender.y - 90, '#ff5a3c', 26, 520);
      state.shake = 14;
      state.slowmo = 30;
      events |= EVENT_KO;
    }
    return events;
  }

  /** Try to land `attacker`'s current attack on `defender`; returns event flags. */
  function resolveMelee(attacker, defender) {
    const move = MOVES[attacker.attackId];
    const gap = Math.abs(defender.x - attacker.x) - FIGHTER.width;
    const vertical = Math.abs(defender.y - attacker.y) < 120;
    const inFront = Math.sign(defender.x - attacker.x) === attacker.facing || gap < 0;
    if (gap > move.range || !vertical || !inFront) return 0;
    if (defender.state === 'ko') return 0;
    attacker.hasHit = true;
    const hitX = attacker.x + attacker.facing * (FIGHTER.width / 2 + move.range / 2);
    const hitY = attacker.y - 96;
    return applyHit(attacker, defender, move, hitX, hitY);
  }

  function resolveProjectileHit(p, defender) {
    const gap = Math.abs(defender.x - p.x) - FIGHTER.width / 2;
    if (gap > PROJECTILE.radius || Math.abs(defender.y - 96 - p.y) > 110) return 0;
    if (defender.state === 'ko') return 0;
    const attacker = state.fighters[p.owner];
    const move = MOVES.special;
    const hitY = p.y;
    return applyHit(attacker, defender, move, p.x, hitY);
  }

  function stepFighter(fighter, foe, pad) {
    const move = fighter.attackId !== null ? MOVES[fighter.attackId] : null;

    if (fighter.state === 'ko') {
      fighter.stateT += 1;
      fighter.vx *= 0.86;
      return 0;
    }
    if (fighter.state === 'hurt') {
      fighter.stateT += 1;
      const stun = fighter.stun ?? 16;
      if (fighter.stateT >= stun) {
        fighter.state = 'idle';
        fighter.stateT = 0;
        fighter.vx = 0;
      }
      return 0;
    }
    if (fighter.state === 'jab' || fighter.state === 'heavy' || fighter.state === 'special') {
      fighter.stateT += 1;
      let events = 0;
      if (move !== null && fighter.stateT === move.startup + 1) {
        if (fighter.state === 'special') spawnProjectile(fighter);
      }
      if (move !== null && !fighter.hasHit && fighter.state !== 'special'
        && fighter.stateT > move.startup && fighter.stateT <= move.startup + move.active) {
        events |= resolveMelee(fighter, foe);
      }
      if (move !== null && fighter.stateT >= totalFrames(move)) {
        fighter.state = 'idle';
        fighter.stateT = 0;
        fighter.attackId = null;
      }
      return events;
    }

    // Free to act: face the foe, then read the pad.
    fighter.facing = foe.x >= fighter.x ? 1 : -1;
    let events = 0;
    if (pad.jab) events |= startAttack(fighter, 'jab');
    else if (pad.heavy) events |= startAttack(fighter, 'heavy');
    else if (pad.special && fighter.meter >= MOVES.special.cost) events |= startAttack(fighter, 'special');
    else if (pad.jump && fighter.onGround) {
      fighter.vy = -FIGHTER.jumpSpeed;
      fighter.onGround = false;
      fighter.state = 'jump';
      fighter.stateT = 0;
      events |= EVENT_JUMP;
    } else if (pad.block && fighter.onGround) {
      fighter.state = 'block';
      fighter.stateT = 0;
      fighter.vx = 0;
    } else {
      fighter.vx = pad.move * FIGHTER.walkSpeed;
      fighter.state = pad.move !== 0 ? 'walk' : 'idle';
      fighter.stateT += 1;
    }
    if (fighter.state === 'block') fighter.stateT += 1;
    return events;
  }

  function stepPhysics(fighter) {
    fighter.x += fighter.vx * STEP;
    if (!fighter.onGround || fighter.vy !== 0) {
      fighter.y += fighter.vy * STEP;
      fighter.vy += FIGHTER.gravity * STEP;
      if (fighter.y >= FIELD.groundY) {
        fighter.y = FIELD.groundY;
        fighter.vy = 0;
        fighter.onGround = true;
        if (fighter.state === 'jump') {
          fighter.state = 'idle';
          fighter.stateT = 0;
        }
      }
    }
    fighter.x = Math.min(FIELD.right, Math.max(FIELD.left, fighter.x));
    // A knocked-out fighter lies flat, body stretched out behind the feet:
    // keep the feet far enough from the wall that the whole body stays visible.
    if (fighter.state === 'ko') {
      fighter.x = Math.min(FIELD.right - 170, Math.max(FIELD.left + 170, fighter.x));
    }
  }

  function separateBodies() {
    const [a, b] = state.fighters;
    const overlap = FIGHTER.bodyGap - Math.abs(b.x - a.x);
    if (overlap > 0 && a.y === FIELD.groundY && b.y === FIELD.groundY) {
      const push = overlap / 2;
      const dir = b.x >= a.x ? 1 : -1;
      a.x = Math.min(FIELD.right, Math.max(FIELD.left, a.x - dir * push));
      b.x = Math.min(FIELD.right, Math.max(FIELD.left, b.x + dir * push));
    }
  }

  function endRound(winner, reason) {
    state.winner = winner;
    state.roundEndReason = reason;
    state.phase = 'roundEnd';
    state.phaseT = 0;
    if (winner >= 0) {
      state.fighters[winner].wins += 1;
      state.fighters[winner].state = 'win';
      state.fighters[winner].stateT = 0;
    }
  }

  function checkRoundEnd() {
    const [a, b] = state.fighters;
    if (a.hp <= 0 || b.hp <= 0) {
      const winner = a.hp <= 0 && b.hp <= 0 ? -1 : a.hp > 0 ? 0 : 1;
      endRound(winner, 'K.O.');
      return EVENT_KO | EVENT_ROUND;
    }
    if (state.timerFrames <= 0) {
      const winner = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1;
      endRound(winner, 'TIME UP');
      return EVENT_ROUND;
    }
    return 0;
  }

  function stepFight(pads) {
    let events = 0;
    if (state.hitstop > 0) {
      state.hitstop -= 1;
    } else {
      const dtScale = state.slowmo > 0 ? 0.35 : 1;
      void dtScale;
      for (let i = 0; i < 2; i += 1) {
        events |= stepFighter(state.fighters[i], state.fighters[1 - i], pads[i]);
      }
      for (let i = 0; i < 2; i += 1) stepPhysics(state.fighters[i]);
      separateBodies();
      if (state.slowmo > 0) state.slowmo -= 1;
    }

    // Projectiles fly even during hitstop's tail; they die off-screen or on hit.
    for (let i = state.projectiles.length - 1; i >= 0; i -= 1) {
      const p = state.projectiles[i];
      p.x += p.vx * STEP;
      p.life -= STEP;
      const foe = state.fighters[1 - p.owner];
      const hit = resolveProjectileHit(p, foe);
      if (hit !== 0) {
        events |= hit;
        state.projectiles.splice(i, 1);
        continue;
      }
      if (p.life <= 0 || p.x < FIELD.left - 60 || p.x > FIELD.right + 60) {
        state.projectiles.splice(i, 1);
      }
    }

    // Particles always animate.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.age += STEP;
      pt.x += pt.vx * STEP;
      pt.y += pt.vy * STEP;
      pt.vy += 900 * STEP;
      if (pt.age >= pt.life) state.particles.splice(i, 1);
    }
    if (state.shake > 0) state.shake -= 0.5;

    state.timerFrames -= 1;
    if (state.phase === 'fight') events |= checkRoundEnd();
    return events;
  }

  function nextPhase() {
    if (state.phase === 'roundEnd') {
      const winner = state.winner;
      if (winner >= 0 && state.fighters[winner].wins >= ROUNDS_TO_WIN) {
        state.matchWinner = winner;
        state.phase = 'matchEnd';
        state.phaseT = 0;
        return EVENT_MATCH;
      }
      if (state.round < MAX_ROUNDS || winner < 0) {
        if (winner >= 0) state.round += 1;
        resetPositions();
        state.phase = 'intro';
        state.phaseT = 0;
        return EVENT_BELL;
      }
      // Final round drawn: most round wins takes it; still tied, most health.
      const [a, b] = state.fighters;
      const matchWinner = a.wins !== b.wins ? (a.wins > b.wins ? 0 : 1) : a.hp !== b.hp ? (a.hp > b.hp ? 0 : 1) : 0;
      state.matchWinner = matchWinner;
      state.phase = 'matchEnd';
      state.phaseT = 0;
      return EVENT_MATCH;
    }
    return 0;
  }

  return {
    state,
    reset() {
      state.phase = 'intro';
      state.phaseT = 0;
      state.round = 1;
      state.matchWinner = -1;
      state.projectiles.length = 0;
      state.particles.length = 0;
      state.shake = 0;
      state.hitstop = 0;
      state.slowmo = 0;
      for (const f of state.fighters) {
        f.wins = 0;
        f.meter = 0;
      }
      resetPositions();
    },
    /** One fixed frame. `pads` is [p1, p2] from input; ignored outside the fight. */
    step(pads) {
      let events = 0;
      state.phaseT += 1;
      if (state.phase === 'intro') {
        if (state.phaseT >= INTRO_FRAMES) {
          state.phase = 'fight';
          state.phaseT = 0;
          events |= EVENT_BELL;
        }
        return events;
      }
      if (state.phase === 'fight') return stepFight(pads);
      if (state.phase === 'roundEnd') {
        // Let the loser finish falling and the winner pose.
        for (let i = 0; i < 2; i += 1) {
          const f = state.fighters[i];
          if (f.state === 'ko') f.stateT += 1;
          if (f.state === 'win') f.stateT += 1;
        }
        if (state.phaseT >= ROUND_END_FRAMES) events |= nextPhase();
        return events;
      }
      if (state.phase === 'matchEnd') {
        const w = state.fighters[state.matchWinner];
        if (w !== undefined) w.stateT += 1;
        return events;
      }
      return events;
    },
  };
}
