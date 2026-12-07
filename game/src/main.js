// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between
// five screens: title, play, paused, game over and mission complete.
//
// ?seed=N fixes the belt. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for
// a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_OVER, EVENT_SURVEY, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput, steerTo } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';
import { STATION } from './config.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

// A tiny synth: thrust hum, survey chime, hit thud, win arpeggio. Silent until
// the first gesture, and silent in screenshot mode.
let audio = null;
function ensureAudio() {
  if (audio || shot) return;
  try {
    audio = new (window.AudioContext || window.webkitAudioContext)();
  } catch { audio = null; }
}
function beep(freq, dur, type, gain) {
  if (!audio) return;
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = type || 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(gain || 0.08, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + dur);
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let clickTarget = null; // world point the autopilot is steering to, or null
  let thrusting = false;

  const input = createInput(canvas, (viewTarget) => {
    ensureAudio();
    if (screen !== SCREEN_PLAY) return;
    // Convert the clicked view point into a world point under the camera.
    const camX = Math.max(0, Math.min(4800 - 1280, world.state.ship.x - 640));
    const camY = Math.max(0, Math.min(3200 - 720, world.state.ship.y - 360));
    clickTarget = { x: camX + viewTarget.x, y: camY + viewTarget.y, view: true, vx: viewTarget.x, vy: viewTarget.y };
  });

  function announce(message) {
    status.textContent = message;
  }
  function startGame() {
    ensureAudio();
    world.reset();
    clickTarget = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survey all 6 planets, then dock at Koyor Gate.');
  }
  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (won) { beep(523, 0.25, 'sine', 0.1); setTimeout(() => beep(659, 0.25, 'sine', 0.1), 180); setTimeout(() => beep(784, 0.4, 'sine', 0.1), 360); }
    announce(won ? `Mission complete. Score ${world.state.score}.` : `Mission lost. Score ${world.state.score}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    const keys = input.direction();
    let ctrl = keys;
    const manual = keys.turn !== 0 || keys.thrust || keys.brake;
    if (manual) clickTarget = null;
    if (clickTarget && screen === SCREEN_PLAY) {
      const s = world.state.ship;
      const d = Math.hypot(clickTarget.x - s.x, clickTarget.y - s.y);
      if (d < 40) clickTarget = null;
      else ctrl = steerTo(s, clickTarget.x, clickTarget.y, 300);
    }
    thrusting = !!ctrl.thrust;
    world.state.thrusting = thrusting;
    const events = world.step(STEP, ctrl);
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
    else if (events & EVENT_SURVEY) beep(880, 0.2, 'sine', 0.09);
    else if (events & EVENT_HIT) beep(110, 0.25, 'sawtooth', 0.1);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        if (screen === SCREEN_TITLE) world.step(STEP, { turn: 0, thrust: 0, brake: 0 });
        else step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const target = clickTarget ? { x: clickTarget.vx, y: clickTarget.vy, view: true } : null;
    renderer.draw(world.state, screen, best, target);
  }

  canvas.addEventListener('pointerdown', () => {
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) startGame();
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
