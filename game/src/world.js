// The world of the Koyor Belt: the ship, the planets, the belt, the beacons and the
// log of what was found. Pure simulation — no DOM, no drawing — so a screenshot
// scene can play it forward from a fresh world and a test can run it in Node.
import { ASTEROID, BEACON_RANGE, BEACON_SECONDS, BEACONS, BELT, PLANETS, SHIP, STATION, SUN, SURVEY_RANGE, SURVEY_SECONDS, WIN_TIME_BONUS, WORLD } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_SURVEY = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;
export const EVENT_SCAN = 16;
export const EVENT_DOCK = 32;

const TAU = Math.PI * 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** A fresh world from a seeded generator. */
export function createWorld(rng) {
  const state = {
    time: 0,
    ship: {
      x: STATION.x + 150, y: STATION.y + 60, vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: SHIP.fuelMax, hull: SHIP.hullMax, invulnerable: 0,
    },
    credits: 0,
    cargo: { data: 0, ice: 0, ore: 0, spores: 0, gas: 0, crystal: 0 },
    surveyed: {},
    surveyProgress: 0,
    surveyTarget: null,
    scanned: {},
    scanProgress: 0,
    scanTarget: null,
    docked: false,
    log: [],
    won: false,
    over: false,
    score: 0,
    asteroids: [],
    stars: [],
    nebulas: [],
  };

  // Two layers of background stars and a few soft nebulas, placed once per seed.
  for (let i = 0; i < 260; i++) {
    state.stars.push({ x: rng.range(0, WORLD.width), y: rng.range(0, WORLD.height), r: rng.range(0.6, 2.0), tw: rng.range(0, TAU), layer: i % 2 });
  }
  for (let i = 0; i < 7; i++) {
    state.nebulas.push({ x: rng.range(300, WORLD.width - 300), y: rng.range(300, WORLD.height - 300), r: rng.range(320, 620), hue: i % 3 });
  }
  // The asteroid belt: a ring around the sun, each rock drifting slowly along it.
  for (let i = 0; i < BELT.count; i++) {
    const a = rng.range(0, TAU);
    const r = rng.range(BELT.inner, BELT.outer);
    const verts = [];
    const n = rng.int(6, 9);
    for (let v = 0; v < n; v++) verts.push(rng.range(0.75, 1.15));
    state.asteroids.push({
      x: BELT.cx + Math.cos(a) * r, y: BELT.cy + Math.sin(a) * r,
      radius: rng.range(ASTEROID.minRadius, ASTEROID.maxRadius),
      angle: a, orbit: r, speed: rng.range(0.008, 0.02) * (rng.next() < 0.5 ? 1 : -1),
      spin: rng.range(-0.4, 0.4), rot: rng.range(0, TAU), verts,
    });
  }
  // Each belt is laid out from the same chart, jittered by the seed, so two
  // seeds play the same game on a different map. Surface detail is fixed at
  // build so the render never invents it.
  state.planets = PLANETS.map((base) => {
    const p = { ...base, x: base.x + rng.range(-140, 140), y: base.y + rng.range(-140, 140), spots: [] };
    for (let i = 0; i < 9; i++) {
      const a = rng.range(0, TAU);
      const d = rng.range(0, p.radius * 0.55);
      p.spots.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d, r: rng.range(3, p.radius * 0.22) });
    }
    return p;
  });

  function log(text) {
    state.log.push({ t: state.time, text });
    if (state.log.length > 40) state.log.shift();
  }

  function reset() {
    const fresh = createWorld(rng).state;
    for (const key of Object.keys(state)) state[key] = fresh[key];
  }

  log('Launched from Koyor Gate. Survey all 6 planets, then dock home.');

  /** One fixed step. ctrl: { turn (-1..1), thrust (0/1), brake, target {x,y}|null }. */
  function step(dt, ctrl) {
    if (state.over || state.won) return 0;
    const ship = state.ship;
    let events = 0;
    state.time += dt;
    if (ship.invulnerable > 0) ship.invulnerable -= dt;

    // Steering: turn, thrust along the nose, gentle drag, brake.
    ship.angle += (ctrl.turn || 0) * SHIP.turnSpeed * dt;
    if (ctrl.thrust && ship.fuel > 0) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelDrain * dt);
    }
    const drag = 1 - 0.12 * dt;
    ship.vx *= drag;
    ship.vy *= drag;
    if (ctrl.brake) {
      const b = Math.max(0, 1 - SHIP.brake * dt);
      ship.vx *= b;
      ship.vy *= b;
    }
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx *= SHIP.maxSpeed / speed;
      ship.vy *= SHIP.maxSpeed / speed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    ship.x = Math.max(40, Math.min(WORLD.width - 40, ship.x));
    ship.y = Math.max(40, Math.min(WORLD.height - 40, ship.y));

    // Asteroids drift along the belt.
    for (const a of state.asteroids) {
      a.angle += a.speed * dt;
      a.rot += a.spin * dt;
      a.x = BELT.cx + Math.cos(a.angle) * a.orbit;
      a.y = BELT.cy + Math.sin(a.angle) * a.orbit;
    }

    // Surveying: slow and close to an unsurveyed planet fills the progress ring.
    let near = null;
    for (const p of state.planets) {
      if (!state.surveyed[p.id] && dist(ship.x, ship.y, p.x, p.y) < p.radius + SURVEY_RANGE) { near = p; break; }
    }
    if (near && speed < 120) {
      state.surveyTarget = near.id;
      state.surveyProgress += dt;
      if (state.surveyProgress >= SURVEY_SECONDS) {
        state.surveyed[near.id] = true;
        state.cargo[near.unit] += near.yield;
        state.credits += near.credit;
        state.score += 100;
        state.surveyProgress = 0;
        state.surveyTarget = null;
        events |= EVENT_SURVEY;
        log(`Surveyed ${near.name}: +${near.yield} ${near.resource}, +${near.credit} credits.`);
      }
    } else {
      state.surveyTarget = null;
      state.surveyProgress = Math.max(0, state.surveyProgress - dt * 2);
    }

    // Beacons: drift close for a second to scan the derelict.
    let beacon = null;
    for (const b of BEACONS) {
      if (!state.scanned[b.id] && dist(ship.x, ship.y, b.x, b.y) < BEACON_RANGE) { beacon = b; break; }
    }
    if (beacon) {
      state.scanTarget = beacon.id;
      state.scanProgress += dt;
      if (state.scanProgress >= BEACON_SECONDS) {
        state.scanned[beacon.id] = true;
        state.credits += 25;
        state.score += 40;
        state.scanProgress = 0;
        state.scanTarget = null;
        events |= EVENT_SCAN;
        log(`Scanned ${beacon.name}: black-box data recovered, +25 credits.`);
      }
    } else {
      state.scanTarget = null;
      state.scanProgress = 0;
    }

    // Docking at the Gate: refuel, patch the hull, and finish the mission.
    const dockDist = dist(ship.x, ship.y, STATION.x, STATION.y);
    const wasDocked = state.docked;
    state.docked = dockDist < STATION.dockRadius && speed < 90;
    if (state.docked && !wasDocked) {
      events |= EVENT_DOCK;
      ship.fuel = SHIP.fuelMax;
      ship.hull = SHIP.hullMax;
      log('Docked at Koyor Gate: tanks full, hull patched.');
      const done = state.planets.every((p) => state.surveyed[p.id]);
      if (done) {
        state.won = true;
        const bonus = Math.max(0, Math.round(WIN_TIME_BONUS - state.time));
        state.score += bonus + state.credits;
        events |= EVENT_WIN;
        log(`Mission complete! All 6 planets surveyed. Time bonus +${bonus}.`);
      }
    }

    // The sun burns a careless pilot.
    const sunDist = dist(ship.x, ship.y, SUN.x, SUN.y);
    if (sunDist < SUN.heatRadius) {
      ship.hull -= SUN.heatDps * dt;
      if (ship.invulnerable <= 0) {
        ship.invulnerable = 1;
        log('Warning: solar heat is burning the hull!');
      }
    }

    // Asteroid hits: damage, a bounce and a short shield.
    if (ship.invulnerable <= 0) {
      for (const a of state.asteroids) {
        if (dist(ship.x, ship.y, a.x, a.y) < a.radius + SHIP.radius) {
          ship.hull -= ASTEROID.hitDamage;
          ship.invulnerable = 1.2;
          ship.vx = -ship.vx * 0.6 + (ship.x - a.x) * 2;
          ship.vy = -ship.vy * 0.6 + (ship.y - a.y) * 2;
          events |= EVENT_HIT;
          log(`Hull hit by an asteroid! -${ASTEROID.hitDamage} hull.`);
          break;
        }
      }
    }

    if (ship.hull <= 0 || (ship.fuel <= 0 && speed < 5 && !state.docked)) {
      ship.hull = Math.max(0, ship.hull);
      state.over = true;
      events |= EVENT_OVER;
      log(ship.hull <= 0 ? 'Hull breached. The Kestrel is lost.' : 'Out of fuel, adrift in the dark.');
    }
    return events;
  }

  return { state, step, reset, log };
}

/** How many planets are surveyed, and the cargo total, for the HUD. */
export function surveyedCount(state) {
  return state.planets.filter((p) => state.surveyed[p.id]).length;
}
export function cargoTotal(state) {
  return Object.values(state.cargo).reduce((a, b) => a + b, 0);
}
export function nearestUnsurveyed(state) {
  const s = state.ship;
  let best = null;
  let bestD = Infinity;
  for (const p of state.planets) {
    if (state.surveyed[p.id]) continue;
    const d = dist(s.x, s.y, p.x, p.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}
