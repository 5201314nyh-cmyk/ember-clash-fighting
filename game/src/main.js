// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), sounds answer the
// world's events, and the renderer paints what is there. The game moves between
// four screens: title, play, paused and match over.
//
// ?seed=N fixes the lantern flicker and spark spray. ?shot=title|fight|clash|ko
// (with &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BELL, EVENT_BLOCK, EVENT_HEAVY, EVENT_HIT, EVENT_JAB, EVENT_JUMP, EVENT_KO, EVENT_MATCH, EVENT_ROUND, EVENT_SPECIAL } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

// The play-test driver reads the live world through this handle.
window.__game = { world, state: world.state };

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? null;
  } catch {
    return null;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  // Keep painting every frame (not just twice): the screenshot driver sets the
  // viewport override after the tab opens, and a paint from before it lands
  // would freeze the canvas at the wrong size.
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted === 2) window.__shotReady = true;
    requestAnimationFrame(paint);
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(window);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each round.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Round 1. Kiko versus Sora. Fight!');
  }

  function endMatch() {
    screen = SCREEN_OVER;
    const w = world.state.fighters[world.state.matchWinner];
    const line = `Best result: ${w.def.name} wins ${w.wins}–${world.state.fighters[1 - world.state.matchWinner].wins}`;
    if (best === null || line !== best) {
      best = line;
      saveBest(best);
    }
    announce(`${w.def.name} wins the match, ${w.wins} rounds to ${world.state.fighters[1 - world.state.matchWinner].wins}. Press Enter to fight again.`);
  }

  function playEvents(events) {
    if (events & EVENT_JAB) audio.jab();
    if (events & EVENT_HEAVY) audio.heavy();
    if (events & EVENT_SPECIAL) audio.special();
    if (events & EVENT_JUMP) audio.jump();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_BLOCK) audio.block();
    if (events & EVENT_KO) audio.ko();
    if (events & EVENT_BELL) audio.bell();
    if (events & EVENT_ROUND) {
      const s = world.state;
      announce(s.winner >= 0 ? `${s.fighters[s.winner].def.name} takes round ${s.round}.` : 'Round drawn.');
    }
    if (events & EVENT_MATCH) endMatch();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      audio.ui();
      startMatch();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.ui();
      startMatch();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    const pads = input.pads();
    const events = world.step(pads);
    playEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running fight rather than letting the timer run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A click anywhere starts the fight too, for mouse players.
  canvas.addEventListener('pointerdown', () => {
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      audio.unlock();
      audio.ui();
      startMatch();
    }
  });

  window.addEventListener('resize', () => renderer.resize());
  renderer.resize();
  announce('Ember Clash. Two players, one rooftop. Press Enter to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
