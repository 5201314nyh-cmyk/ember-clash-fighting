// The screenshot scenes behind ?shot=title|fight|clash|ko. Each one plays the real
// rules forward from a fresh world, steered by a short script of pads, so the
// frame is what a real fight looks like and the same seed always gives the
// same frame. No state is faked: health drops, meters and projectiles all come
// from the fight itself.

import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const EMPTY = { move: 0, jump: false, block: false, jab: false, heavy: false, special: false };
const FRAMES_PER_SECOND = 60;

function pad(overrides) {
  return { ...EMPTY, ...overrides };
}

/** Step the world `frames` times, computing pads with `drive(frame, state)`. */
function play(world, frames, drive) {
  for (let frame = 0; frame < frames; frame += 1) {
    const pads = drive(frame, world.state);
    world.step(pads);
  }
}

/** Walk the two fighters together until they are `gap` apart, then stop. */
function approach(frame, state, gap) {
  const [a, b] = state.fighters;
  const apart = Math.abs(b.x - a.x);
  if (apart <= gap) return [pad({}), pad({})];
  return [pad({ move: 1 }), pad({ move: -1 })];
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best line to show. Names: title, fight, clash, ko (anything else is title).
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'fight' && name !== 'clash' && name !== 'ko') {
    play(world, 40, () => [pad({}), pad({})]);
    return { screen: SCREEN_TITLE, best: 'Two players · One keyboard · Best of three rounds' };
  }

  if (name === 'fight') {
    // Walk together, trade blows for a few seconds, and stop while both
    // fighters are still standing with visibly dented health bars.
    for (let frame = 0; frame < 8 * FRAMES_PER_SECOND; frame += 1) {
      const state = world.state;
      if (state.phase === 'fight' && (state.fighters[0].hp <= 45 || state.fighters[1].hp <= 45)) break;
      let pads;
      if (state.phase !== 'fight') pads = [pad({}), pad({})];
      else {
        const [a, b] = state.fighters;
        if (Math.abs(b.x - a.x) > 130) pads = approach(frame, state, 130);
        else {
          const p1 = frame % 5 === 0 ? pad({ jab: true }) : pad({});
          const p2 = frame % 9 === 0 ? pad({ heavy: true }) : pad({ block: frame % 7 < 3 });
          pads = [p1, p2];
        }
      }
      world.step(pads);
    }
    return { screen: SCREEN_PLAY, best: null };
  }

  if (name === 'clash') {
    // Two specials crossing mid-screen: trade jabs until both meters are full,
    // step apart, then fire together and catch the shots in flight.
    let stage = 'charge';
    let apartFrames = 0;
    let fired = false;
    let settle = null;
    for (let frame = 0; frame < 30 * FRAMES_PER_SECOND; frame += 1) {
      const s = world.state;
      let pads;
      if (s.phase !== 'fight') {
        pads = [pad({}), pad({})];
      } else if (stage === 'charge') {
        const [a, b] = s.fighters;
        if (Math.abs(b.x - a.x) > 120) pads = approach(frame, s, 120);
        else {
          pads = [
            frame % 2 === 0 ? pad({ jab: true }) : pad({}),
            frame % 2 === 1 ? pad({ jab: true }) : pad({}),
          ];
        }
        if (a.meter >= 50 && b.meter >= 50) stage = 'apart';
      } else if (stage === 'apart') {
        pads = [pad({ move: -1 }), pad({ move: 1 })];
        apartFrames += 1;
        if (apartFrames >= 45) {
          stage = 'fire';
          fired = false;
        }
      } else if (stage === 'fire') {
        pads = fired ? [pad({}), pad({})] : [pad({ special: true }), pad({ special: true })];
        fired = true;
        if (s.projectiles.length >= 2) stage = 'settle';
      } else {
        pads = [pad({}), pad({})];
        if (settle === null) settle = 16;
        settle -= 1;
        if (settle <= 0) break;
      }
      world.step(pads);
      // Safety: if the charge dragged on and someone is nearly out, fire anyway.
      if (stage === 'charge' && (s.fighters[0].hp <= 25 || s.fighters[1].hp <= 25)) stage = 'apart';
    }
    return { screen: SCREEN_PLAY, best: null };
  }

  // ko: Kiko walks in and works Sora over with heavies while Sora stands still,
  // until the round ends on a knockout.
  for (let frame = 0; frame < 60 * FRAMES_PER_SECOND; frame += 1) {
    const state = world.state;
    if (state.phase === 'roundEnd') break;
    let pads;
    if (state.phase !== 'fight') pads = [pad({}), pad({})];
    else {
      const [a, b] = state.fighters;
      pads = Math.abs(b.x - a.x) > 120
        ? [pad({ move: 1 }), pad({})]
        : [pad({ heavy: true }), pad({})];
    }
    world.step(pads);
  }
  play(world, 30, () => [pad({}), pad({})]);
  return { screen: SCREEN_PLAY, best: null };
}

export { STEP };
