// Everything on screen, drawn on one canvas: the lantern rooftop at dusk, the
// two fighters (each drawn from canvas shapes in a pose from its fight state),
// projectiles and sparks, the health/timer/meter HUD, and the title, pause,
// round and match screens. The renderer never changes the world.

import { FIELD, FIGHTER, MOVES, PALETTE, FONT, FIGHTERS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const LANTERNS = [
  { x: 150, y: 118, r: 30, sway: 0.9 },
  { x: 330, y: 92, r: 24, sway: 1.3 },
  { x: 640, y: 78, r: 34, sway: 0.7 },
  { x: 950, y: 96, r: 26, sway: 1.1 },
  { x: 1130, y: 122, r: 30, sway: 0.8 },
];
const TORCHES = [
  { x: 210, y: FIELD.groundY },
  { x: 1070, y: FIELD.groundY },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function line(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 'bold') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function textOutline(ctx, str, x, y, size, color, outline = 'rgba(20, 8, 30, 0.9)', width = 6) {
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = width;
  ctx.strokeStyle = outline;
  ctx.lineJoin = 'round';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

/**
 * A fighter's pose, derived from its state: how far it leans, how far its front
 * arm reaches, how low it crouches, how far it tilts when hurt, and whether it
 * lies flat after a knockout. The drawing below only reads this pose.
 */
function poseOf(f) {
  const t = f.stateT;
  const bob = Math.sin((t + f.index * 30) * 0.09) * 2;
  const pose = { lean: 0, arm: 0.25, crouch: 0, tilt: 0, air: f.y < FIELD.groundY ? 1 : 0, bob, lie: 0, guard: 0 };
  if (f.state === 'walk') {
    pose.lean = 0.12 * f.facing;
    pose.arm = 0.3;
    pose.bob = Math.sin(t * 0.35) * 3;
  } else if (f.state === 'jump') {
    pose.lean = 0.1 * f.facing;
    pose.arm = 0.5;
    pose.crouch = -0.12;
  } else if (f.state === 'block') {
    pose.guard = 1;
    pose.crouch = 0.16;
    pose.lean = -0.08 * f.facing;
    pose.arm = 0.1;
  } else if (f.state === 'jab' || f.state === 'heavy' || f.state === 'special') {
    const move = MOVES[f.state];
    const total = move.startup + move.active + move.recovery;
    const p = Math.min(1, t / total);
    const reach = f.state === 'heavy' ? 1 : f.state === 'special' ? 0.7 : 0.85;
    // Arm shoots out during the active frames, then pulls back.
    const activeP = t <= move.startup ? t / move.startup : t <= move.startup + move.active ? 1 : 1 - (t - move.startup - move.active) / move.recovery;
    pose.arm = 0.25 + reach * Math.max(0, activeP);
    pose.lean = (0.1 + 0.22 * Math.max(0, activeP)) * f.facing;
    pose.crouch = 0.06 * Math.max(0, activeP);
    void p;
  } else if (f.state === 'hurt') {
    pose.tilt = -0.22 * f.facing;
    pose.lean = -0.18 * f.facing;
    pose.arm = 0.15;
  } else if (f.state === 'ko') {
    pose.lie = Math.min(1, t / 14);
    pose.tilt = -Math.PI / 2 * 0.96 * pose.lie * f.facing;
  } else if (f.state === 'win') {
    pose.arm = 0.9;
    pose.lean = -0.06 * f.facing;
    pose.bob = Math.sin(t * 0.12) * 3;
  }
  return pose;
}

/** Draw one fighter at its feet position (x, y), facing `facing` (1 right, -1 left). */
function drawFighter(ctx, f) {
  const def = f.def;
  const pose = poseOf(f);
  const h = FIGHTER.height;
  const crouchPx = pose.crouch * 26;
  const feetY = f.y - crouchPx;
  const hipY = feetY - h * 0.42;
  const shoulderY = feetY - h * 0.78;
  const headY = feetY - h * 0.9;

  ctx.save();
  ctx.translate(f.x, feetY);
  ctx.rotate(pose.tilt);
  ctx.scale(f.facing, 1);
  // Soft contact shadow.
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(0, 4, 52, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  const lean = pose.lean * 30;
  const armReach = pose.arm * 62;

  if (def.id === 'kiko') {
    // Bushy tail with a flame tip, swaying behind.
    const wag = Math.sin((f.stateT + f.index * 40) * 0.11) * 8;
    ctx.strokeStyle = def.body;
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, hipY - feetY + 6);
    ctx.quadraticCurveTo(-52, hipY - feetY - 6 + wag, -58, hipY - feetY - 44 + wag);
    ctx.stroke();
    ctx.fillStyle = def.accent;
    ellipse(ctx, -58, hipY - feetY - 46 + wag, 10, 12);
    // Legs: two sturdy stances, front leg forward when walking.
    const stride = f.state === 'walk' ? Math.sin(f.stateT * 0.35) * 12 : 4;
    line(ctx, -8, hipY - feetY, -14 - stride, 0, 13, def.dark);
    line(ctx, 10, hipY - feetY, 16 + stride, 0, 13, def.dark);
    // Torso: orange with a cream chest.
    ctx.fillStyle = def.body;
    ctx.beginPath();
    ctx.moveTo(-20, hipY - feetY);
    ctx.quadraticCurveTo(-26, shoulderY - feetY, -14, shoulderY - feetY);
    ctx.lineTo(14, shoulderY - feetY);
    ctx.quadraticCurveTo(26, hipY - feetY, 20, hipY - feetY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.belly;
    ellipse(ctx, 4, (shoulderY + hipY) / 2 - feetY + 4, 12, 22);
    // Back arm (guarded) and front arm (the striking one).
    line(ctx, -10, shoulderY - feetY + 4, -26, shoulderY - feetY + 26, 10, def.body);
    line(ctx, 8, shoulderY - feetY + 2, 8 + armReach, shoulderY - feetY + 2 + pose.guard * 8, 11, def.body);
    ctx.fillStyle = def.belly;
    ellipse(ctx, 8 + armReach, shoulderY - feetY + 2 + pose.guard * 8, 8, 8);
    // Head: fox muzzle, ears, headband with flowing tails.
    ctx.fillStyle = def.body;
    ctx.beginPath();
    ctx.moveTo(-16, headY - feetY - 6);
    ctx.lineTo(-20, headY - feetY - 30);
    ctx.lineTo(-4, headY - feetY - 16);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(12, headY - feetY - 6);
    ctx.lineTo(18, headY - feetY - 30);
    ctx.lineTo(26, headY - feetY - 12);
    ctx.closePath();
    ctx.fill();
    ellipse(ctx, 4, headY - feetY, 20, 17);
    ctx.fillStyle = def.belly;
    ellipse(ctx, 20, headY - feetY + 6, 10, 7);
    ctx.fillStyle = '#241207';
    ellipse(ctx, 26, headY - feetY + 4, 3, 2.4);
    ctx.fillStyle = '#fff';
    ellipse(ctx, 10, headY - feetY - 3, 3.4, 4.4);
    ctx.fillStyle = '#241207';
    ellipse(ctx, 11, headY - feetY - 3, 1.8, 2.4);
    // Red headband, tails streaming back.
    ctx.strokeStyle = '#d92b2b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-14, headY - feetY - 12);
    ctx.quadraticCurveTo(4, headY - feetY - 18, 22, headY - feetY - 12);
    ctx.stroke();
    const flutter = Math.sin((f.stateT + 10) * 0.2) * 6;
    line(ctx, -14, headY - feetY - 12, -38, headY - feetY - 20 + flutter, 5, '#d92b2b');
    line(ctx, -14, headY - feetY - 10, -34, headY - feetY - 2 + flutter, 5, '#c22424');
    void lean;
  } else {
    // Sora the heron: long neck, crest, wing-arms, long legs.
    const sway = Math.sin((f.stateT + f.index * 40) * 0.09) * 4;
    // Long legs, one stepping forward.
    const stride = f.state === 'walk' ? Math.sin(f.stateT * 0.35) * 12 : 4;
    line(ctx, -6, hipY - feetY, -12 - stride, 0, 8, def.dark);
    line(ctx, 8, hipY - feetY, 14 + stride, 0, 8, def.dark);
    // Body: pale blue, belly white, swept-back wing.
    ctx.fillStyle = def.body;
    ctx.beginPath();
    ctx.moveTo(-18, hipY - feetY);
    ctx.quadraticCurveTo(-24, shoulderY - feetY + 6, -12, shoulderY - feetY);
    ctx.lineTo(12, shoulderY - feetY);
    ctx.quadraticCurveTo(24, hipY - feetY, 18, hipY - feetY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.belly;
    ellipse(ctx, 4, (shoulderY + hipY) / 2 - feetY + 4, 11, 20);
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.moveTo(-12, shoulderY - feetY + 8);
    ctx.quadraticCurveTo(-40, shoulderY - feetY + 26 + sway, -46, shoulderY - feetY + 52 + sway);
    ctx.quadraticCurveTo(-24, shoulderY - feetY + 34, -10, shoulderY - feetY + 22);
    ctx.closePath();
    ctx.fill();
    // Wing-arm: the striking limb, pale with a dark tip.
    line(ctx, 8, shoulderY - feetY + 2, 8 + armReach, shoulderY - feetY - 6 + pose.guard * 10, 10, def.body);
    ctx.fillStyle = def.dark;
    ellipse(ctx, 8 + armReach, shoulderY - feetY - 6 + pose.guard * 10, 7, 6);
    // Long neck rising to the head, crest feathers streaming back.
    ctx.strokeStyle = def.body;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(2, shoulderY - feetY);
    ctx.quadraticCurveTo(10, headY - feetY + 16, 12, headY - feetY + 2);
    ctx.stroke();
    ctx.fillStyle = def.body;
    ellipse(ctx, 13, headY - feetY, 15, 12);
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.moveTo(2, headY - feetY - 8);
    ctx.lineTo(-22, headY - feetY - 22 + sway);
    ctx.lineTo(-4, headY - feetY - 2);
    ctx.closePath();
    ctx.fill();
    // Long beak and bright eye.
    ctx.fillStyle = '#ffb03a';
    ctx.beginPath();
    ctx.moveTo(24, headY - feetY - 2);
    ctx.lineTo(46, headY - feetY + 2);
    ctx.lineTo(24, headY - feetY + 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ellipse(ctx, 16, headY - feetY - 3, 3.4, 4.2);
    ctx.fillStyle = '#12222e';
    ellipse(ctx, 17, headY - feetY - 3, 1.8, 2.4);
    void lean;
  }
  ctx.restore();
}

function drawProjectile(ctx, p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.35, p.color);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.kind === 'kiko' ? '#ff5a1e' : '#bfe9ff';
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  // Tail streaks behind the shot.
  ctx.strokeStyle = p.color;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  const dir = Math.sign(p.vx) || 1;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-dir * (18 + i * 10), -6 + i * 6);
    ctx.lineTo(-dir * (34 + i * 10), -6 + i * 6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBackground(ctx, time) {
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.groundY + 2);
  // Stars fading in up high.
  ctx.fillStyle = 'rgba(255, 240, 200, 0.8)';
  for (let i = 0; i < 40; i += 1) {
    const sx = (i * 173) % FIELD.width;
    const sy = (i * 97) % 180;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 0.001 + i));
    ctx.globalAlpha = tw * 0.8;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Low moon with a soft halo.
  const moon = ctx.createRadialGradient(1080, 130, 10, 1080, 130, 120);
  moon.addColorStop(0, 'rgba(255, 233, 184, 0.9)');
  moon.addColorStop(0.4, 'rgba(255, 233, 184, 0.25)');
  moon.addColorStop(1, 'rgba(255, 233, 184, 0)');
  ctx.fillStyle = moon;
  ctx.fillRect(940, 0, 280, 280);
  ctx.fillStyle = PALETTE.moon;
  ellipse(ctx, 1080, 130, 52, 52);
  ctx.fillStyle = 'rgba(220, 180, 120, 0.5)';
  ellipse(ctx, 1062, 118, 10, 8);
  ellipse(ctx, 1096, 146, 13, 9);
  ellipse(ctx, 1088, 112, 6, 5);
  // Far rooftops, dark against the sunset.
  ctx.fillStyle = PALETTE.roofFar;
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.lineTo(0, 420); ctx.lineTo(90, 420); ctx.lineTo(90, 396); ctx.lineTo(150, 396); ctx.lineTo(150, 420);
  ctx.lineTo(260, 420); ctx.lineTo(260, 380); ctx.lineTo(360, 380); ctx.lineTo(360, 420);
  ctx.lineTo(520, 420); ctx.lineTo(520, 400); ctx.lineTo(600, 400); ctx.lineTo(600, 420);
  ctx.lineTo(760, 420); ctx.lineTo(760, 388); ctx.lineTo(880, 388); ctx.lineTo(880, 420);
  ctx.lineTo(1020, 420); ctx.lineTo(1020, 402); ctx.lineTo(1120, 402); ctx.lineTo(1120, 420);
  ctx.lineTo(1280, 420); ctx.lineTo(1280, 470);
  ctx.closePath();
  ctx.fill();
  // Lit windows on the far roofs.
  ctx.fillStyle = 'rgba(255, 190, 90, 0.85)';
  for (let i = 0; i < 14; i += 1) {
    const wx = 40 + i * 88;
    const wy = 428 + (i % 3) * 12;
    if (i % 4 !== 3) ctx.fillRect(wx, wy, 12, 16);
  }
  // Near roofline behind the fighters.
  ctx.fillStyle = PALETTE.roofNear;
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.lineTo(0, 520); ctx.lineTo(180, 520); ctx.lineTo(180, 500); ctx.lineTo(320, 500); ctx.lineTo(320, 520);
  ctx.lineTo(640, 520); ctx.lineTo(640, 496); ctx.lineTo(760, 496); ctx.lineTo(760, 520);
  ctx.lineTo(1080, 520); ctx.lineTo(1080, 502); ctx.lineTo(1200, 502); ctx.lineTo(1200, 520);
  ctx.lineTo(1280, 520); ctx.lineTo(1280, 560);
  ctx.closePath();
  ctx.fill();
  // Hanging paper lanterns, swaying gently.
  for (const l of LANTERNS) {
    const sway = Math.sin(time * 0.0011 * l.sway) * 6;
    const lx = l.x + sway;
    ctx.strokeStyle = '#1c1024';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(l.x, 0);
    ctx.lineTo(lx, l.y - l.r);
    ctx.stroke();
    const glow = ctx.createRadialGradient(lx, l.y, 4, lx, l.y, l.r * 2.2);
    glow.addColorStop(0, 'rgba(255, 176, 58, 0.5)');
    glow.addColorStop(1, 'rgba(255, 176, 58, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, l.y, l.r * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.lantern;
    ellipse(ctx, lx, l.y, l.r * 0.82, l.r);
    ctx.fillStyle = '#ffb03a';
    ellipse(ctx, lx, l.y, l.r * 0.5, l.r * 0.72);
    ctx.fillStyle = '#7a1d08';
    ctx.fillRect(lx - 6, l.y - l.r - 6, 12, 6);
    ctx.fillRect(lx - 6, l.y + l.r, 12, 6);
  }
  // The rooftop floor the fight happens on.
  ctx.fillStyle = PALETTE.floor;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.fillStyle = PALETTE.floorEdge;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 8);
  ctx.strokeStyle = PALETTE.floorLine;
  ctx.lineWidth = 2;
  for (let x = 40; x < FIELD.width; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, FIELD.groundY + 10);
    ctx.lineTo(x - 14, FIELD.height);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, FIELD.groundY + 44);
  ctx.lineTo(FIELD.width, FIELD.groundY + 44);
  ctx.stroke();
  // Torches at the floor's edges, flames flickering.
  for (const t of TORCHES) {
    ctx.fillStyle = '#3a2115';
    ctx.fillRect(t.x - 4, t.y - 46, 8, 46);
    const fl = 12 + Math.sin(time * 0.02 + t.x) * 3;
    const flame = ctx.createRadialGradient(t.x, t.y - 56, 2, t.x, t.y - 56, 26);
    flame.addColorStop(0, '#fff3b0');
    flame.addColorStop(0.5, PALETTE.torch);
    flame.addColorStop(1, 'rgba(255, 90, 46, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.ellipse(t.x, t.y - 56, 12, fl + 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHealthBar(ctx, x, y, w, hp, color, flip) {
  ctx.fillStyle = PALETTE.hpBack;
  roundRect(ctx, x, y, w, 26, 6);
  ctx.fill();
  const frac = Math.max(0, hp / FIGHTER.maxHp);
  const barW = (w - 6) * frac;
  ctx.fillStyle = frac < 0.25 ? PALETTE.hpLow : color;
  ctx.beginPath();
  if (flip) {
    ctx.moveTo(x + w - 3, y + 3);
    ctx.lineTo(x + w - 3 - barW, y + 3);
    ctx.lineTo(x + w - 3 - barW, y + 23);
    ctx.lineTo(x + w - 3, y + 23);
  } else {
    ctx.moveTo(x + 3, y + 3);
    ctx.lineTo(x + 3 + barW, y + 3);
    ctx.lineTo(x + 3 + barW, y + 23);
    ctx.lineTo(x + 3, y + 23);
  }
  ctx.closePath();
  ctx.fill();
  // Segment ticks every 25 HP.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let i = 1; i < 4; i += 1) ctx.fillRect(x + (w * i) / 4 - 1, y + 3, 2, 20);
}

function drawMeter(ctx, x, y, w, meter, color, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, x, y, w, 10, 5);
  ctx.fill();
  const frac = Math.max(0, meter / FIGHTER.maxMeter);
  const barW = (w - 4) * frac;
  ctx.fillStyle = frac >= 1 ? '#ffffff' : color;
  ctx.beginPath();
  if (flip) {
    roundRect(ctx, x + w - 2 - barW, y + 2, barW, 6, 3);
  } else {
    roundRect(ctx, x + 2, y + 2, barW, 6, 3);
  }
  ctx.fill();
  if (frac >= 1) {
    // Beside the bar, not above the special's name label.
    text(ctx, 'SPECIAL READY', flip ? x - 12 : x + w + 12, y + 5, 13, '#ffffff', flip ? 'right' : 'left');
  }
}

function drawPips(ctx, cx, y, wins, color) {
  for (let i = 0; i < 2; i += 1) {
    ctx.beginPath();
    ctx.arc(cx - 14 + i * 28, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < wins ? color : 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawHud(ctx, state) {
  const [a, b] = state.fighters;
  // Top panel.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 24, 16, FIELD.width - 48, 92, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 207, 63, 0.5)';
  ctx.lineWidth = 2;
  roundRect(ctx, 24, 16, FIELD.width - 48, 92, 12);
  ctx.stroke();
  text(ctx, a.def.name, 48, 40, 26, a.def.accent, 'left');
  text(ctx, b.def.name, FIELD.width - 48, 40, 26, b.def.accent, 'right');
  text(ctx, a.def.title, 48, 64, 14, PALETTE.muted, 'left', 'normal');
  text(ctx, b.def.title, FIELD.width - 48, 64, 14, PALETTE.muted, 'right', 'normal');
  drawHealthBar(ctx, 48, 76, 480, a.hp, PALETTE.hpP1, false);
  drawHealthBar(ctx, FIELD.width - 528, 76, 480, b.hp, PALETTE.hpP2, true);
  drawPips(ctx, 560, 44, a.wins, PALETTE.hpP1);
  drawPips(ctx, 720, 44, b.wins, PALETTE.hpP2);
  // Round timer in the middle.
  ctx.fillStyle = '#1c1024';
  ctx.beginPath();
  ctx.arc(640, 62, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  const secs = Math.max(0, Math.ceil(state.timerFrames / 60));
  text(ctx, String(secs), 640, 63, 30, secs <= 10 ? PALETTE.ko : PALETTE.text);
  text(ctx, `ROUND ${state.round}`, 640, 104, 13, PALETTE.muted);
  // Meters along the bottom.
  drawMeter(ctx, 48, FIELD.height - 34, 300, a.meter, PALETTE.meter, false);
  drawMeter(ctx, FIELD.width - 348, FIELD.height - 34, 300, b.meter, PALETTE.meterP2, true);
  text(ctx, `${a.def.name}  ${a.def.specialName}`, 48, FIELD.height - 52, 13, PALETTE.muted, 'left', 'normal');
  text(ctx, `${b.def.specialName}  ${b.def.name}`, FIELD.width - 48, FIELD.height - 52, 13, PALETTE.muted, 'right', 'normal');
}

function drawBanner(ctx, main, sub) {
  ctx.fillStyle = 'rgba(16, 8, 26, 0.45)';
  ctx.fillRect(0, 250, FIELD.width, 150);
  textOutline(ctx, main, 640, 310, 84, '#fff6e6');
  if (sub !== undefined) text(ctx, sub, 640, 366, 24, PALETTE.muted);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const scale = { x: 1, y: 1, ox: 0, oy: 0 };
  let time = 0;

  function fit() {
    const w = canvas.clientWidth || FIELD.width;
    const h = canvas.clientHeight || FIELD.height;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const s = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    scale.x = s;
    scale.y = s;
    scale.ox = (canvas.width - FIELD.width * s) / 2;
    scale.oy = (canvas.height - FIELD.height * s) / 2;
  }

  function drawTitle(state, best) {
    drawBackground(ctx, time);
    ctx.fillStyle = 'rgba(16, 8, 26, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // The two fighters flank the card, facing each other across it.
    const f0 = state.fighters[0];
    const f1 = state.fighters[1];
    const x0 = f0.x;
    const x1 = f1.x;
    f0.x = 150;
    f1.x = 1130;
    drawFighter(ctx, f0);
    drawFighter(ctx, f1);
    f0.x = x0;
    f1.x = x1;
    textOutline(ctx, 'EMBER CLASH', 640, 150, 96, '#ffcf3f');
    text(ctx, 'KIKO the Ember Fox  vs  SORA the Frost Heron', 640, 222, 26, PALETTE.text);
    text(ctx, 'Two fighters. One rooftop. Best of three rounds.', 640, 258, 18, PALETTE.muted, 'center', 'normal');
    // Controls card.
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 290, 300, 700, 190, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, 290, 300, 700, 190, 14);
    ctx.stroke();
    text(ctx, 'PLAYER 1 — KIKO', 340, 336, 20, FIGHTERS[0].accent, 'left');
    text(ctx, 'PLAYER 2 — SORA', 940, 336, 20, FIGHTERS[1].accent, 'right');
    text(ctx, 'A / D move    W jump    S block', 340, 372, 17, PALETTE.text, 'left', 'normal');
    text(ctx, 'F jab    G heavy    H special', 340, 402, 17, PALETTE.text, 'left', 'normal');
    text(ctx, '← / → move    ↑ jump    ↓ block', 940, 372, 17, PALETTE.text, 'right', 'normal');
    text(ctx, ', jab    . heavy    / special', 940, 402, 17, PALETTE.text, 'right', 'normal');
    text(ctx, 'Special costs 50 meter — meter builds as you fight.  P pauses · M mutes · R restarts', 640, 452, 15, PALETTE.muted, 'center', 'normal');
    const blink = 0.55 + 0.45 * Math.sin(time * 0.006);
    ctx.globalAlpha = blink;
    text(ctx, 'PRESS ENTER TO FIGHT', 640, 548, 30, '#ffffff');
    ctx.globalAlpha = 1;
    if (best !== undefined && best !== null) {
      text(ctx, best, 640, 592, 17, PALETTE.muted, 'center', 'normal');
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(16, 8, 26, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawBanner(ctx, 'PAUSED', 'P to resume · R to restart the match');
  }

  function drawOver(state, best) {
    drawBackground(ctx, time);
    const winner = state.fighters[state.matchWinner];
    if (winner !== undefined) {
      const w = { ...winner, state: 'win', stateT: state.phaseT };
      drawFighter(ctx, w);
    }
    ctx.fillStyle = 'rgba(16, 8, 26, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = state.fighters[state.matchWinner];
    textOutline(ctx, `${w.def.name} WINS!`, 640, 240, 84, w.def.accent);
    text(ctx, `${w.def.name} ${w.def.title} takes the rooftop, ${w.wins} rounds to ${state.fighters[1 - state.matchWinner].wins}.`, 640, 310, 22, PALETTE.text, 'center', 'normal');
    if (best !== undefined && best !== null) text(ctx, best, 640, 352, 17, PALETTE.muted, 'center', 'normal');
    const blink = 0.55 + 0.45 * Math.sin(time * 0.006);
    ctx.globalAlpha = blink;
    text(ctx, 'PRESS ENTER TO FIGHT AGAIN', 640, 420, 28, '#ffffff');
    ctx.globalAlpha = 1;
    text(ctx, 'R restarts the match · M mutes', 640, 462, 16, PALETTE.muted, 'center', 'normal');
  }

  return {
    resize: fit,
    /** Paint one frame. `screen` is one of the SCREEN_* constants; `best` is a line for the title/over screens. */
    draw(state, screen, best) {
      time += 16;
      fit();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#11141b';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale.x, 0, 0, scale.y, scale.ox, scale.oy);
      // Screen shake on heavy hits and KOs.
      if (state.shake > 0.5) {
        const s = state.shake;
        ctx.translate((Math.random() - 0.5) * s * 2, (Math.random() - 0.5) * s * 2);
      }
      if (screen === SCREEN_TITLE) {
        drawTitle(state, best);
        return;
      }
      if (screen === SCREEN_OVER) {
        drawOver(state, best);
        return;
      }
      drawBackground(ctx, time);
      for (const p of state.projectiles) drawProjectile(ctx, p);
      // The fighter further back (higher y) draws first so the front one overlaps.
      const ordered = [...state.fighters].sort((a, b) => a.y - b.y);
      for (const f of ordered) drawFighter(ctx, f);
      // Sparks.
      for (const pt of state.particles) {
        ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      drawHud(ctx, state);
      if (state.phase === 'intro') {
        const label = state.round === 1 ? 'ROUND 1' : state.round === 2 ? 'ROUND 2' : 'FINAL ROUND';
        const sub = state.phaseT < 45 ? 'Get ready…' : 'FIGHT!';
        drawBanner(ctx, label, sub);
      } else if (state.phase === 'roundEnd') {
        const main = state.roundEndReason === 'K.O.' ? 'K.O.!' : 'TIME UP';
        const sub = state.winner >= 0
          ? `${state.fighters[state.winner].def.name} takes round ${state.round}`
          : 'A draw — the round is fought again';
        drawBanner(ctx, main, sub);
      }
      if (screen === SCREEN_PAUSED) drawPaused();
      // Footer hints during the fight.
      if (screen === SCREEN_PLAY) {
        text(ctx, 'P1: A/D move · W jump · S block · F jab · G heavy · H special      P2: arrows + , . /', 640, FIELD.height - 8, 13, 'rgba(255,246,230,0.55)', 'center', 'normal');
      }
    },
  };
}
