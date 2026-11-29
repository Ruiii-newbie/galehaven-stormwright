// render.js — draws the dusk harbour: gradient sky, low sun, shimmering sea,
// cliffs, the lighthouse with its sweeping beam, and every part the player
// built, its sticks tinted by how close they are to snapping.

const SKY_TOP = '#241640';
const SKY_MID = '#6b2d5e';
const SKY_LOW = '#ff7e3d';
const SEA = '#1d4258';
const SEA_DEEP = '#12293d';
const CLIFF = '#3a2f3f';
const CLIFF_LIGHT = '#57455c';
const ISLE = '#413347';

function lerpColor(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

function stickColor(stick) {
  const base =
    stick.type === 'plank'
      ? '#a9804e'
      : stick.type === 'pier'
        ? '#8a6b42'
        : stick.type === 'crate'
          ? '#b98a4a'
          : stick.type === 'wheel'
            ? '#5d6b7a'
            : '#c9a06a';
  const s = stick.stress();
  if (s < 0.45) return base;
  return lerpColor(base, '#ff2d2d', (s - 0.45) / 0.55);
}

export function drawSky(ctx, w, h, time, storm) {
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  g.addColorStop(0, SKY_TOP);
  g.addColorStop(0.55, SKY_MID);
  g.addColorStop(1, SKY_LOW);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h * 0.72);

  // Stars fading in at the top.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 40; i++) {
    const x = (i * 173.3) % w;
    const y = (i * 97.7) % 190;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 0.7 + i));
    ctx.globalAlpha = tw * (1 - y / 260);
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;

  // Low sun, half-sunk behind the sea haze.
  const sunX = w * 0.62;
  const sunY = h * 0.62;
  const sg = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 120);
  sg.addColorStop(0, 'rgba(255,214,140,0.95)');
  sg.addColorStop(0.35, 'rgba(255,150,80,0.55)');
  sg.addColorStop(1, 'rgba(255,120,60,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd68c';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
  ctx.fill();

  // Slow clouds, darker when a storm runs.
  ctx.fillStyle = storm ? 'rgba(30,22,48,0.85)' : 'rgba(90,52,96,0.55)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 311 + time * (6 + i * 2)) % (w + 320)) - 160;
    const cy = 90 + i * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 120, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawSea(ctx, w, h, time, waterY, x0, x1) {
  const g = ctx.createLinearGradient(0, waterY, 0, h);
  g.addColorStop(0, SEA);
  g.addColorStop(1, SEA_DEEP);
  ctx.fillStyle = g;
  ctx.fillRect(0, waterY, w, h - waterY);
  // Sun glitter on the water.
  ctx.strokeStyle = 'rgba(255,180,110,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const y = waterY + 12 + i * 11;
    const phase = time * 1.4 + i * 1.7;
    const cx = w * 0.62 + Math.sin(phase) * 30;
    const len = 26 + ((i * 37) % 40);
    ctx.beginPath();
    ctx.moveTo(cx - len, y);
    ctx.lineTo(cx + len, y);
    ctx.stroke();
  }
  // Wave lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    const y = waterY + 26 + i * 22;
    ctx.beginPath();
    for (let x = x0; x <= x1; x += 24) {
      const yy = y + Math.sin(x * 0.02 + time * 1.8 + i) * 3;
      if (x === x0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
}

export function drawCliffs(ctx, w, h) {
  // Left cliff.
  ctx.fillStyle = CLIFF;
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.lineTo(300, 560);
  ctx.lineTo(300, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  // Right isle.
  ctx.fillStyle = ISLE;
  ctx.beginPath();
  ctx.moveTo(980, 540);
  ctx.lineTo(w, 540);
  ctx.lineTo(w, h);
  ctx.lineTo(980, h);
  ctx.closePath();
  ctx.fill();
  // Rock highlights.
  ctx.strokeStyle = CLIFF_LIGHT;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.lineTo(300, 560);
  ctx.moveTo(980, 540);
  ctx.lineTo(w, 540);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(40, 600);
  ctx.lineTo(120, 640);
  ctx.moveTo(180, 620);
  ctx.lineTo(260, 700);
  ctx.moveTo(1030, 590);
  ctx.lineTo(1100, 650);
  ctx.moveTo(1150, 600);
  ctx.lineTo(1220, 680);
  ctx.stroke();
  // Grass tufts on top.
  ctx.strokeStyle = '#5d7a4a';
  ctx.lineWidth = 2;
  for (const [x, y] of [[60, 560], [150, 560], [240, 560], [1020, 540], [1200, 540]]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y - 10);
    ctx.moveTo(x + 3, y);
    ctx.lineTo(x + 5, y - 12);
    ctx.stroke();
  }
}

export function drawLighthouse(ctx, time) {
  const bx = 1130;
  const baseY = 540;
  // Tower: white with red bands.
  ctx.fillStyle = '#f2ead8';
  ctx.fillRect(bx - 22, baseY - 168, 44, 168);
  ctx.fillStyle = '#c8443c';
  ctx.fillRect(bx - 22, baseY - 168, 44, 22);
  ctx.fillRect(bx - 22, baseY - 104, 44, 20);
  ctx.fillRect(bx - 22, baseY - 42, 44, 20);
  // Lamp room + beacon.
  ctx.fillStyle = '#2b2b33';
  ctx.fillRect(bx - 16, baseY - 192, 32, 26);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(bx, baseY - 179, 9, 0, Math.PI * 2);
  ctx.fill();
  // Sweeping beam.
  const ang = time * 0.5;
  const bx0 = bx;
  const by0 = baseY - 179;
  const len = 520;
  const spread = 0.14;
  const grad = ctx.createLinearGradient(bx0, by0, bx0 + Math.cos(ang) * len, by0 + Math.sin(ang) * len);
  grad.addColorStop(0, 'rgba(255,233,168,0.5)');
  grad.addColorStop(1, 'rgba(255,233,168,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(bx0, by0);
  ctx.arc(bx0, by0, len, ang - spread, ang + spread);
  ctx.closePath();
  ctx.fill();
}

function drawBalloon(ctx, x, y, time) {
  const wob = Math.sin(time * 2 + x * 0.01) * 3;
  ctx.fillStyle = '#ff5d73';
  ctx.beginPath();
  ctx.ellipse(x + wob, y, 17, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(x + wob - 6, y - 7, 5, 8, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a2f3d';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + wob - 6, y + 19);
  ctx.lineTo(x + wob + 6, y + 19);
  ctx.lineTo(x, y + 27);
  ctx.closePath();
  ctx.stroke();
}

export function drawWorld(ctx, game) {
  const { world, w, h, time } = game;
  drawSky(ctx, w, h, time, world.storm);
  drawSea(ctx, w, h, time, world.waterY, world.waterX0, world.waterX1);
  drawCliffs(ctx, w, h);
  drawLighthouse(ctx, time);

  // Storm rain — the Perfect Storm rains harder.
  if (world.storm) {
    const drops = world.superStorm ? 110 : 60;
    ctx.strokeStyle = world.superStorm ? 'rgba(200,220,255,0.55)' : 'rgba(200,220,255,0.4)';
    ctx.lineWidth = 1;
    for (let i = 0; i < drops; i++) {
      const rx = (i * 211 + time * 900) % (w + 40);
      const ry = (i * 137 + time * 1400) % h;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 8, ry + 22);
      ctx.stroke();
    }
  }

  // Ropes first (under sticks).
  ctx.strokeStyle = '#e8dcc0';
  ctx.lineWidth = 2;
  for (const r of world.ropes) {
    if (r.dead) continue;
    const mx = (r.a.x + r.b.x) / 2;
    const my = (r.a.y + r.b.y) / 2 + Math.max(0, Math.hypot(r.b.x - r.a.x, r.b.y - r.a.y) * 0.04);
    ctx.beginPath();
    ctx.moveTo(r.a.x, r.a.y);
    ctx.quadraticCurveTo(mx, my, r.b.x, r.b.y);
    ctx.stroke();
  }

  // Sticks, tinted by stress.
  for (const s of world.sticks) {
    if (s.dead) continue;
    ctx.strokeStyle = stickColor(s);
    ctx.lineWidth = s.type === 'plank' ? 9 : s.type === 'pier' ? 7 : 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.a.x, s.a.y);
    ctx.lineTo(s.b.x, s.b.y);
    ctx.stroke();
    if (s.stress() > 0.75) {
      ctx.strokeStyle = 'rgba(255,45,45,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.a.x, s.a.y);
      ctx.lineTo(s.b.x, s.b.y);
      ctx.stroke();
    }
  }

  // Anchor bolts (pinned joints the player builds from).
  for (const p of world.points) {
    if (p.dead || !p.pinned) continue;
    ctx.fillStyle = '#d8d8de';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5d6b7a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Points that are things: balloons, wheels, weights, bombs, test ball.
  for (const part of game.parts) {
    if (part.dead) continue;
    if (part.type === 'balloon') {
      const top = part.points[0];
      drawBalloon(ctx, top.x, top.y, time);
    } else if (part.type === 'wheel') {
      const c = part.center;
      ctx.strokeStyle = '#3c4653';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 19, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#8a94a3';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (part.type === 'weight') {
      const p = part.points[0];
      ctx.fillStyle = '#7a828c';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(p.x - 4, p.y - 4, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (part.type === 'bomb') {
      const p = part.points[0];
      const blink = Math.sin(time * 14) > 0;
      ctx.fillStyle = '#2b2b33';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = blink ? '#ff5d3c' : '#ffb347';
      ctx.beginPath();
      ctx.arc(p.x + 4, p.y - 9, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (part.type === 'testball') {
      const p = part.point;
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a6d1a';
      ctx.beginPath();
      ctx.arc(p.x - 4, p.y - 3, 2.5, 0, Math.PI * 2);
      ctx.arc(p.x + 4, p.y - 3, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Particles (debris, splashes, blast puffs).
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;

  // Drag preview: the beam / rope the player is about to place.
  if (game.drag) {
    const { x1, y1, x2, y2, tool } = game.drag;
    ctx.strokeStyle = tool === 'rope' ? 'rgba(232,220,192,0.8)' : 'rgba(201,160,106,0.8)';
    ctx.lineWidth = tool === 'rope' ? 2 : 6;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(x1, y1, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Storm line for the tower challenge. The label sits on a dark pill so
  // it stays readable even when a tower stands in front of it.
  if (game.activeChallenge === 'tower' || world.storm) {
    ctx.strokeStyle = 'rgba(255,210,62,0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(60, 560 - 240);
    ctx.lineTo(300, 560 - 240);
    ctx.stroke();
    ctx.setLineDash([]);
    const label = 'STORM LINE — build above this';
    ctx.font = 'bold 13px system-ui, sans-serif';
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(20,14,36,0.78)';
    ctx.fillRect(60, 560 - 268, tw + 12, 20);
    ctx.fillStyle = 'rgba(255,210,62,0.95)';
    ctx.fillText(label, 66, 560 - 254);
  }

  // Beacon target line for the lift challenge.
  if (game.activeChallenge === 'lift') {
    ctx.strokeStyle = 'rgba(255,233,168,0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(60, 380);
    ctx.lineTo(1260, 380);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,233,168,0.9)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('BEACON — lift the crate above this', 64, 372);
  }

  // Win banner.
  if (game.banner) {
    ctx.fillStyle = 'rgba(20,14,36,0.82)';
    const bw = 460;
    ctx.fillRect((w - bw) / 2, 96, bw, 74);
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    ctx.strokeRect((w - bw) / 2, 96, bw, 74);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.banner.title, w / 2, 128);
    ctx.fillStyle = '#fff';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(game.banner.sub, w / 2, 154);
    ctx.textAlign = 'left';
  }
}
