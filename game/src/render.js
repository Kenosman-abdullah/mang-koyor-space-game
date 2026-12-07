// Paints the Koyor Belt: parallax starfield, the sun, six planets, the Gate,
// the belt, the ship, and the HUD — fuel, hull, credits, cargo, the log of what
// was found, the minimap and the objective. Screens: title, play, paused, over, win.
import { BEACONS, BELT, PALETTE, SHIP, STATION, SUN, VIEW, WORLD } from './config.js';
import { cargoTotal, surveyedCount } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const TAU = Math.PI * 2;

function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  function camera(state) {
    const s = state.ship;
    return {
      x: Math.max(0, Math.min(WORLD.width - VIEW.width, s.x - VIEW.width / 2)),
      y: Math.max(0, Math.min(WORLD.height - VIEW.height, s.y - VIEW.height / 2)),
    };
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBackground(cam, state) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, PALETTE.space1);
    g.addColorStop(1, PALETTE.space0);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Nebulas, far layer.
    const nebCols = [PALETTE.nebula1, PALETTE.nebula2, PALETTE.nebula3];
    for (const n of state.nebulas) {
      const sx = n.x - cam.x * 0.25;
      const sy = n.y - cam.y * 0.25;
      if (sx < -n.r || sx > VIEW.width + n.r || sy < -n.r || sy > VIEW.height + n.r) continue;
      const rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
      rg.addColorStop(0, nebCols[n.hue] + '55');
      rg.addColorStop(1, nebCols[n.hue] + '00');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(sx, sy, n.r, 0, TAU);
      ctx.fill();
    }
    // Stars, two parallax layers, gently twinkling.
    for (const st of state.stars) {
      const par = st.layer === 0 ? 0.4 : 0.7;
      const sx = st.x - cam.x * par;
      const sy = st.y - cam.y * par;
      const wx = ((sx % WORLD.width) + WORLD.width) % WORLD.width;
      const wy = ((sy % WORLD.height) + WORLD.height) % WORLD.height;
      if (wx > VIEW.width || wy > VIEW.height) continue;
      const a = 0.45 + 0.4 * Math.sin(state.time * 1.5 + st.tw);
      ctx.globalAlpha = a;
      ctx.fillStyle = '#dfe9ff';
      ctx.beginPath();
      ctx.arc(wx, wy, st.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSun(cam) {
    const sx = SUN.x - cam.x;
    const sy = SUN.y - cam.y;
    const glow = ctx.createRadialGradient(sx, sy, SUN.radius * 0.4, sx, sy, SUN.radius * 2.6);
    glow.addColorStop(0, 'rgba(255, 209, 102, 0.55)');
    glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, SUN.radius * 2.6, 0, TAU);
    ctx.fill();
    const core = ctx.createRadialGradient(sx - 20, sy - 20, 10, sx, sy, SUN.radius);
    core.addColorStop(0, PALETTE.sunCore);
    core.addColorStop(1, PALETTE.sun);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(sx, sy, SUN.radius, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff8e0';
    ctx.font = 'bold 15px ' + 'system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KOYOR', sx, sy + 5);
  }

  function drawPlanet(cam, p, state) {
    const sx = p.x - cam.x;
    const sy = p.y - cam.y;
    if (sx < -140 || sx > VIEW.width + 140 || sy < -140 || sy > VIEW.height + 140) return;
    // Orbit ring around the sun for orientation.
    ctx.strokeStyle = 'rgba(147, 165, 196, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(SUN.x - cam.x, SUN.y - cam.y, Math.hypot(p.x - SUN.x, p.y - SUN.y), 0, TAU);
    ctx.stroke();
    const g = ctx.createRadialGradient(sx - p.radius * 0.35, sy - p.radius * 0.35, p.radius * 0.1, sx, sy, p.radius);
    g.addColorStop(0, p.colour);
    g.addColorStop(1, p.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, p.radius, 0, TAU);
    ctx.fill();
    // Surface spots.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (const sp of p.spots || []) {
      ctx.beginPath();
      ctx.arc(sx + sp.dx, sy + sp.dy, sp.r, 0, TAU);
      ctx.fill();
    }
    if (p.id === 'orun') {
      ctx.strokeStyle = 'rgba(255, 240, 200, 0.5)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(sx, sy, p.radius * 1.5, p.radius * 0.32, -0.35, 0, TAU);
      ctx.stroke();
    }
    // Surveyed check, or a pulsing marker when it is the next target.
    const done = !!state.surveyed[p.id];
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = done ? PALETTE.green : PALETTE.text;
    ctx.fillText(`${done ? '✓ ' : ''}${p.name}`, sx, sy - p.radius - 26);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(p.kind + ' — ' + p.resource, sx, sy + p.radius + 18);
    if (!done) {
      const pulse = 0.5 + 0.5 * Math.sin(state.time * 3);
      ctx.strokeStyle = `rgba(242, 201, 76, ${0.35 + 0.45 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, p.radius + 10 + pulse * 4, 0, TAU);
      ctx.stroke();
    }
    // Survey progress ring.
    if (state.surveyTarget === p.id && state.surveyProgress > 0) {
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(sx, sy, p.radius + 22, -Math.PI / 2, -Math.PI / 2 + TAU * (state.surveyProgress / 2));
      ctx.stroke();
      ctx.fillStyle = PALETTE.cyan;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText('SURVEYING…', sx, sy + p.radius + 36);
    }
  }

  function drawStation(cam, state) {
    const sx = STATION.x - cam.x;
    const sy = STATION.y - cam.y;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(state.time * 0.25);
    ctx.strokeStyle = '#9fd8ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, STATION.radius, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = '#4fc3f7';
    ctx.lineWidth = 8;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, STATION.radius, (i * TAU) / 3, (i * TAU) / 3 + 0.9);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#cfe8ff';
    ctx.beginPath();
    ctx.arc(sx, sy, 8, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(STATION.name, sx, sy - STATION.radius - 12);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Dock to refuel — return here when all 6 are surveyed', sx, sy + STATION.radius + 18);
  }

  function drawBeacons(cam, state) {
    for (const b of BEACONS) {
      const sx = b.x - cam.x;
      const sy = b.y - cam.y;
      if (sx < -40 || sx > VIEW.width + 40 || sy < -40 || sy > VIEW.height + 40) continue;
      const done = !!state.scanned[b.id];
      const blink = done ? 1 : 0.4 + 0.6 * Math.abs(Math.sin(state.time * 2.5));
      ctx.globalAlpha = blink;
      ctx.fillStyle = done ? PALETTE.green : PALETTE.gold;
      ctx.beginPath();
      ctx.arc(sx, sy, 6, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = done ? PALETTE.green : PALETTE.gold;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, 12, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = PALETTE.text;
      ctx.font = '12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText((done ? '✓ ' : '') + b.name, sx, sy - 18);
      if (state.scanTarget === b.id && state.scanProgress > 0) {
        ctx.fillStyle = PALETTE.gold;
        ctx.fillText('SCANNING…', sx, sy + 28);
      }
    }
  }

  function drawAsteroids(cam, state) {
    ctx.fillStyle = '#8b7f74';
    ctx.strokeStyle = '#5c534a';
    ctx.lineWidth = 1.5;
    for (const a of state.asteroids) {
      const sx = a.x - cam.x;
      const sy = a.y - cam.y;
      if (sx < -60 || sx > VIEW.width + 60 || sy < -60 || sy > VIEW.height + 60) continue;
      ctx.beginPath();
      for (let i = 0; i < a.verts.length; i++) {
        const ang = a.rot + (i / a.verts.length) * TAU;
        const r = a.radius * a.verts[i];
        const px = sx + Math.cos(ang) * r;
        const py = sy + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawShip(cam, state, target) {
    const s = state.ship;
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    if (target && target.view) {
      ctx.strokeStyle = 'rgba(79, 195, 247, 0.8)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(target.x - cam.x, target.y - cam.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(target.x - cam.x, target.y - cam.y, 10, 0, TAU);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(s.angle);
    const blink = s.invulnerable > 0 && Math.floor(state.time * 12) % 2 === 0;
    ctx.globalAlpha = blink ? 0.35 : 1;
    // Engine flame.
    if (state.thrusting) {
      const fl = 16 + Math.random() * 10;
      ctx.fillStyle = '#ff9f43';
      ctx.beginPath();
      ctx.moveTo(-SHIP.radius * 0.7, -7);
      ctx.lineTo(-SHIP.radius * 0.7 - fl, 0);
      ctx.lineTo(-SHIP.radius * 0.7, 7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.ship;
    ctx.strokeStyle = PALETTE.shipAccent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(SHIP.radius + 6, 0);
    ctx.lineTo(-SHIP.radius, -10);
    ctx.lineTo(-SHIP.radius * 0.45, 0);
    ctx.lineTo(-SHIP.radius, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4fc3f7';
    ctx.beginPath();
    ctx.arc(2, 0, 4, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function bar(x, y, w, h, frac, colour, label, value) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(x, y, w, h, 5);
    ctx.fill();
    ctx.fillStyle = colour;
    roundRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.min(1, Math.max(0, frac))), h - 4, 3);
    ctx.fill();
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText(`${label} ${value}`, x + 8, y + h / 2 + 4);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${label} ${value}`, x + 8, y + h / 2 + 4);
  }

  function drawHud(state, screen) {
    const s = state.ship;
    // Top bar.
    ctx.fillStyle = PALETTE.panel;
    roundRect(12, 10, 560, 54, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    bar(24, 20, 160, 16, s.fuel / 100, s.fuel < 25 ? PALETTE.red : PALETTE.gold, 'FUEL', Math.round(s.fuel));
    bar(24, 42, 160, 16, s.hull / 100, s.hull < 30 ? PALETTE.red : PALETTE.green, 'HULL', Math.round(s.hull));
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`◈ ${state.credits} credits`, 200, 33);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`Cargo ${cargoTotal(state)}  •  ⏱ ${fmtTime(state.time)}  •  Score ${state.score}`, 200, 53);
    // Objective.
    ctx.fillStyle = PALETTE.panel;
    roundRect(584, 10, 360, 54, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`OBJECTIVE — Survey ${surveyedCount(state)} / 6 planets`, 598, 32);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px system-ui, sans-serif';
    const next = state.planets.find((p) => !state.surveyed[p.id]);
    ctx.fillText(next ? `Next: ${next.name} (${next.resource}) — fly close, hold still` : 'All surveyed! Dock at Koyor Gate', 598, 52);
    drawMinimap(state);
    drawLog(state);
    if (screen === SCREEN_PLAY) {
      ctx.fillStyle = 'rgba(238, 244, 255, 0.75)';
      ctx.font = '12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WASD / arrows fly  •  Space brake  •  Click a spot to autopilot  •  P pause', VIEW.width / 2, 78);
    }
  }

  function drawMinimap(state) {
    const mw = 190;
    const mh = 126;
    const mx = VIEW.width - mw - 12;
    const my = 10;
    const kx = mw / WORLD.width;
    const ky = mh / WORLD.height;
    ctx.fillStyle = PALETTE.panel;
    roundRect(mx, my, mw, mh, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(mx + SUN.x * kx, my + SUN.y * ky, 6, 0, TAU);
    ctx.fill();
    for (const p of state.planets) {
      ctx.fillStyle = state.surveyed[p.id] ? PALETTE.green : p.colour;
      ctx.beginPath();
      ctx.arc(mx + p.x * kx, my + p.y * ky, state.surveyed[p.id] ? 5 : 4, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#9fd8ff';
    ctx.fillRect(mx + STATION.x * kx - 3, my + STATION.y * ky - 3, 6, 6);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(mx + state.ship.x * kx, my + state.ship.y * ky, 4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(5, 7, 15, 0.85)';
    roundRect(mx + 6, my + 6, 108, 16, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MAP — Koyor Belt', mx + 12, my + 18);
  }

  function drawLog(state) {
    const w = 360;
    const h = 132;
    const x = 12;
    const y = VIEW.height - h - 12;
    ctx.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('▤  CAPTAIN’S LOG — what was found', x + 12, y + 20);
    ctx.font = '12px system-ui, sans-serif';
    const lines = state.log.slice(-5);
    lines.forEach((entry, i) => {
      ctx.fillStyle = i === lines.length - 1 ? PALETTE.text : PALETTE.muted;
      const text = `[${fmtTime(entry.t)}] ${entry.text}`;
      ctx.fillText(text.length > 46 ? text.slice(0, 46) + '…' : text, x + 12, y + 42 + i * 18);
    });
    // Cargo strip.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px system-ui, sans-serif';
    const c = state.cargo;
    ctx.fillText(`Cargo: ⬡ Ore ${c.ore}  ❄ Ice ${c.ice}  ✿ Spores ${c.spores}  ◍ Gas ${c.gas}  ◆ Crystal ${c.crystal}  ▣ Data ${c.data}`, x + 12, y + h - 8);
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(3, 6, 14, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.panel;
    roundRect(VIEW.width / 2 - 330, 150, 660, 380, 16);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(title, VIEW.width / 2, 220);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '16px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 268 + i * 28));
  }

  function drawTitle(state, best) {
    overlay('STELLAR DRIFT', ['The Koyor Belt  •  a space exploration game', '', 'Survey all 6 planets, scan the derelict probes,', 'dodge the asteroid belt — then dock home at Koyor Gate.', '', 'WASD / arrows fly  •  Space brake  •  Click to autopilot  •  P pause', '', 'Press ENTER or click to launch'], PALETTE.cyan);
    if (best > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText(`Best score: ${best}`, VIEW.width / 2, 500);
    }
  }

  function draw(state, screen, best, target) {
    const cam = camera(state);
    drawBackground(cam, state);
    drawSun(cam);
    drawAsteroids(cam, state);
    for (const p of state.planets) drawPlanet(cam, p, state);
    drawStation(cam, state);
    drawBeacons(cam, state);
    drawShip(cam, state, target);
    drawHud(state, screen);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) overlay('PAUSED', ['Take a breath, Captain.', '', 'Press P or ENTER to keep flying'], PALETTE.cyan);
    else if (screen === SCREEN_OVER) overlay('MISSION LOST', [`Score ${state.score}  •  Planets surveyed ${surveyedCount(state)} / 6`, '', 'The Kestrel did not make it home.', '', 'Press ENTER to fly again'], PALETTE.red);
    else if (screen === SCREEN_WIN) {
      overlay('MISSION COMPLETE!', [`All 6 planets surveyed — the Koyor Belt is charted.`, `Score ${state.score}  •  Credits ${state.credits}  •  Time ${fmtTime(state.time)}`, '', `Cargo: Ore ${state.cargo.ore}  Ice ${state.cargo.ice}  Spores ${state.cargo.spores}`, `Gas ${state.cargo.gas}  Crystal ${state.cargo.crystal}  Data ${state.cargo.data}`, '', 'Press ENTER to fly again'], PALETTE.green);
    }
  }

  return { draw };
}
