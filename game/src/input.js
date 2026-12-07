// Keyboard and mouse: arrows/WASD fly, Space brakes, P pauses, Enter confirms,
// a mouse click sets an autopilot waypoint the ship steers itself toward.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas, onTarget) {
  const keys = new Set();
  let actions = 0;
  let target = null;

  function key(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }
  window.addEventListener('keydown', (e) => {
    const k = key(e);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === 'enter' || k === ' ') actions |= ACTION_CONFIRM;
    if (k === 'p' || k === 'escape') actions |= ACTION_PAUSE;
  });
  window.addEventListener('keyup', (e) => keys.delete(key(e)));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 1280;
    const y = ((e.clientY - rect.top) / rect.height) * 720;
    target = { x, y, view: true };
    if (onTarget) onTarget(target);
  });

  /** { turn, thrust, brake } from the keys held this frame. */
  function direction() {
    const left = keys.has('arrowleft') || keys.has('a');
    const right = keys.has('arrowright') || keys.has('d');
    const up = keys.has('arrowup') || keys.has('w');
    const down = keys.has('arrowdown') || keys.has('s');
    return {
      turn: (right ? 1 : 0) - (left ? 1 : 0),
      thrust: up ? 1 : 0,
      brake: down || keys.has(' ') ? 1 : 0,
    };
  }
  function takeActions() {
    const a = actions;
    actions = 0;
    return a;
  }
  function clearTarget() { target = null; }
  function getTarget() { return target; }
  return { direction, takeActions, clearTarget, getTarget };
}

/**
 * Autopilot steering: turn toward a world point, thrust when lined up, brake
 * when close or too fast. Used by mouse-click flight and by the screenshot scenes.
 */
export function steerTo(ship, tx, ty, maxSpeed) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const d = Math.hypot(dx, dy);
  const want = Math.atan2(dy, dx);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const speed = Math.hypot(ship.vx, ship.vy);
  const turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  const thrust = Math.abs(diff) < 0.6 && (d > 220 || speed < maxSpeed * 0.5) ? 1 : 0;
  const brake = (d < 240 && speed > 150) || (d < 90 && speed > 60) ? 1 : 0;
  return { turn, thrust, brake, distance: d };
}
