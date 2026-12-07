// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, flown by the same
// autopilot a mouse click uses — so every frame is what a real game looks like
// and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN, nearestUnsurveyed, surveyedCount } from './world.js';
import { steerTo } from './input.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { STATION } from './config.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 32;
const END_LIMIT_SECONDS = 900;

/** Steer the ship: to the nearest unsurveyed planet, to the Gate to refuel when
 *  low, and home to dock once every planet is surveyed. */
function autopilot(state) {
  const ship = state.ship;
  let target = null;
  if (ship.fuel < 25 && !state.docked) {
    target = STATION;
  } else {
    const next = nearestUnsurveyed(state);
    target = next || STATION;
  }
  const close = target === STATION ? 60 : target.radius + 20;
  const d = Math.hypot(target.x - ship.x, target.y - ship.y);
  if (d < close) {
    // Hold still: survey, scan or dock needs a slow ship.
    return { turn: 0, thrust: 0, brake: 1 };
  }
  return steerTo(ship, target.x, target.y, 300);
}

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i++) world.step(STEP, { turn: 0, thrust: 0, brake: 0 });
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  let hold = -1;
  for (let i = 0; i < limit / STEP; i++) {
    const events = world.step(STEP, autopilot(state));
    if (events & EVENT_WIN) return { screen: SCREEN_WIN, best: state.score };
    if (events & EVENT_OVER) return { screen: SCREEN_OVER, best: state.score };
    // The play scene freezes just after the 4th survey, while the ship is
    // still beside that planet — a mid-mission frame, not empty transit.
    if (name === 'play') {
      if (hold < 0 && Object.keys(state.surveyed).length >= 4) hold = 48;
      else if (hold > 0) { hold -= 1; if (hold === 0) break; }
    }
  }
  return { screen: SCREEN_PLAY, best: state.score };
}
