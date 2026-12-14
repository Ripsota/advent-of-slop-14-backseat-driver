import type {
  FloatingText,
  Gift,
  House,
  Lane,
  Obstacle,
  Particle,
  Snowflake,
  SpeechBubble,
  SpeedMode,
  UpcomingNotice,
} from './types';

export interface RenderState {
  width: number;
  height: number;
  time: number;
  worldX: number;
  sleighX: number;
  sleighY: number;
  sleighVy: number;
  targetLane: Lane;
  speedMode: SpeedMode;
  speedPxPerSec: number;
  stunTimer: number;
  laneYs: [number, number, number];
  groundY: number;
  houses: House[];
  obstacles: Obstacle[];
  gifts: Gift[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  snowflakes: Snowflake[];
  santaBubble: SpeechBubble | null;
  reindeerBubble: SpeechBubble | null;
  upcomingNotices: UpcomingNotice[];
  shoutFlash: number;
}

const LANE_LABELS: Record<Lane, string> = {
  0: 'HIGH',
  1: 'MID',
  2: 'LOW',
};

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  state: RenderState,
): void {
  const { width, height, time, worldX, groundY } = state;

  // 1. Vibrant Christmas Eve Sky Gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
  skyGrad.addColorStop(0, '#0b1540');
  skyGrad.addColorStop(0.45, '#192a6b');
  skyGrad.addColorStop(0.82, '#2d468c');
  skyGrad.addColorStop(1, '#5874b5');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Dancing Aurora Borealis Ribbons
  drawAurora(ctx, width, groundY, time);

  // 3. Twinkling Stars & Glowing Full Moon
  drawStarsAndMoon(ctx, width, groundY, time, worldX);

  // 4. Parallax Snowy Hills & Distant Village Glow
  drawParallaxHills(ctx, width, groundY, worldX);

  // 5. Back-layer Snowflakes
  drawSnowflakes(ctx, state.snowflakes, 0);

  // 6. Subtle Flight Lane Guides
  drawLaneGuides(ctx, state);

  // 7. Snowy Ground Strip
  drawGround(ctx, width, height, groundY, worldX);

  // 8. Houses & Chimneys
  for (const house of state.houses) {
    const sx = house.x - worldX;
    if (sx + house.width < -80 || sx > width + 80) continue;
    drawHouse(ctx, house, sx, groundY, time);
  }

  // 9. Obstacles (visible on screen)
  for (const obs of state.obstacles) {
    const sx = obs.x - worldX;
    if (sx + obs.width < -80 || sx > width + 80) continue;
    drawObstacle(ctx, obs, sx, state.laneYs, groundY, time);
  }

  // 10. Faint Gift-Drop Aim Trajectory Arc
  drawDropGuide(ctx, state);

  // 11. Dropped Presents
  for (const gift of state.gifts) {
    const sx = gift.x - worldX;
    drawGift(ctx, gift, sx);
  }

  // 12. Santa's Sleigh & Prancing Reindeer
  drawSleighAndReindeer(ctx, state);

  // 13. Particles & Floating Text
  drawParticles(ctx, state.particles, worldX);
  drawFloatingTexts(ctx, state.floatingTexts, worldX);

  // 14. Foreground Snowflakes
  drawSnowflakes(ctx, state.snowflakes, 1);

  // 15. Right-Edge Advance Horizon Markers for imminent off-screen obstacles
  drawRightEdgeWarnings(ctx, state);
}

function drawAurora(
  ctx: CanvasRenderingContext2D,
  width: number,
  groundY: number,
  time: number,
): void {
  ctx.save();
  for (let band = 0; band < 2; band++) {
    ctx.beginPath();
    const baseY = groundY * (0.18 + band * 0.11);
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= width; x += 36) {
      const wave =
        Math.sin(x * 0.006 + time * (0.6 + band * 0.25) + band * 2) * 26 +
        Math.cos(x * 0.013 - time * 0.4) * 14;
      ctx.lineTo(x, baseY + wave);
    }
    ctx.lineTo(width, baseY + 120);
    ctx.lineTo(0, baseY + 120);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, baseY - 30, 0, baseY + 110);
    if (band === 0) {
      grad.addColorStop(0, 'rgba(64, 249, 185, 0)');
      grad.addColorStop(0.4, 'rgba(64, 249, 185, 0.16)');
      grad.addColorStop(1, 'rgba(94, 210, 255, 0)');
    } else {
      grad.addColorStop(0, 'rgba(255, 118, 214, 0)');
      grad.addColorStop(0.45, 'rgba(180, 120, 255, 0.14)');
      grad.addColorStop(1, 'rgba(64, 249, 185, 0)');
    }
    ctx.fillStyle = grad;
    ctx.fill();
  }
  ctx.restore();
}

function drawStarsAndMoon(
  ctx: CanvasRenderingContext2D,
  width: number,
  groundY: number,
  time: number,
  worldX: number,
): void {
  // Deterministic stars wrapped across width
  ctx.save();
  for (let i = 0; i < 48; i++) {
    const seedX = ((i * 197 + 43) % 1600) / 1600;
    const seedY = ((i * 313 + 17) % 1000) / 1000;
    const x = ((seedX * width - worldX * 0.03) % width + width) % width;
    const y = seedY * groundY * 0.62 + 14;
    const twinkle = 0.45 + 0.55 * Math.sin(time * (1.8 + (i % 5) * 0.5) + i);
    const radius = i % 7 === 0 ? 2.2 : 1.3;
    ctx.fillStyle =
      i % 9 === 0
        ? `rgba(255, 234, 148, ${twinkle})`
        : `rgba(255, 255, 255, ${twinkle * 0.85})`;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glowing golden moon in upper-left sky
  const moonX = Math.max(85, width * 0.13);
  const moonY = Math.max(68, groundY * 0.18);
  const halo = ctx.createRadialGradient(moonX, moonY, 18, moonX, moonY, 78);
  halo.addColorStop(0, 'rgba(255, 244, 184, 0.45)');
  halo.addColorStop(1, 'rgba(255, 244, 184, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 78, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff3b8';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 30, 0, Math.PI * 2);
  ctx.fill();

  // Gentle moon craters
  ctx.fillStyle = 'rgba(229, 198, 110, 0.35)';
  ctx.beginPath();
  ctx.arc(moonX - 8, moonY - 6, 6, 0, Math.PI * 2);
  ctx.arc(moonX + 10, moonY + 8, 4.5, 0, Math.PI * 2);
  ctx.arc(moonX - 3, moonY + 11, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParallaxHills(
  ctx: CanvasRenderingContext2D,
  width: number,
  groundY: number,
  worldX: number,
): void {
  const layers = [
    { speed: 0.12, amp: 46, freq: 0.0045, base: groundY - 72, color: '#3b5799' },
    { speed: 0.25, amp: 32, freq: 0.007, base: groundY - 40, color: '#5c7ec2' },
  ];

  for (const layer of layers) {
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let x = 0; x <= width + 24; x += 24) {
      const wx = x + worldX * layer.speed;
      const y =
        layer.base -
        Math.sin(wx * layer.freq) * layer.amp -
        Math.cos(wx * layer.freq * 0.55) * (layer.amp * 0.5);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, groundY);
    ctx.closePath();
    ctx.fillStyle = layer.color;
    ctx.fill();
  }
}

function drawSnowflakes(
  ctx: CanvasRenderingContext2D,
  snowflakes: Snowflake[],
  layer: number,
): void {
  ctx.save();
  for (const f of snowflakes) {
    if (f.layer !== layer) continue;
    ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawLaneGuides(
  ctx: CanvasRenderingContext2D,
  state: RenderState,
): void {
  const { width, laneYs, targetLane } = state;
  ctx.save();
  ([0, 1, 2] as Lane[]).forEach((lane) => {
    const y = laneYs[lane];
    const isTarget = lane === targetLane;

    ctx.strokeStyle = isTarget
      ? 'rgba(255, 224, 102, 0.28)'
      : 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = isTarget ? 2 : 1;
    ctx.setLineDash([8, 12]);
    ctx.beginPath();
    ctx.moveTo(64, y);
    ctx.lineTo(width - 24, y);
    ctx.stroke();

    // Left-edge lane pill
    ctx.setLineDash([]);
    ctx.fillStyle = isTarget
      ? 'rgba(255, 214, 70, 0.92)'
      : 'rgba(20, 34, 84, 0.65)';
    roundRectPath(ctx, 10, y - 11, 46, 22, 11);
    ctx.fill();

    ctx.font = '700 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isTarget ? '#1c1917' : 'rgba(232, 240, 255, 0.8)';
    ctx.fillText(LANE_LABELS[lane], 33, y + 0.5);
  });
  ctx.restore();
}

function drawGround(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  groundY: number,
  worldX: number,
): void {
  const grad = ctx.createLinearGradient(0, groundY - 8, 0, height);
  grad.addColorStop(0, '#f4f9ff');
  grad.addColorStop(0.3, '#dcebff');
  grad.addColorStop(1, '#b6d2f7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, groundY, width, height - groundY);

  // Rolling snow-drift top highlight
  ctx.beginPath();
  ctx.moveTo(0, groundY + 8);
  for (let x = 0; x <= width + 24; x += 24) {
    const wx = x + worldX;
    const wave = Math.sin(wx * 0.015) * 4;
    ctx.lineTo(x, groundY + wave);
  }
  ctx.lineTo(width, groundY + 14);
  ctx.lineTo(0, groundY + 14);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}

function drawHouse(
  ctx: CanvasRenderingContext2D,
  house: House,
  sx: number,
  groundY: number,
  time: number,
): void {
  ctx.save();
  const baseY = groundY + 4;
  const topY = baseY - house.height;
  const cx = sx + house.chimneyOffsetX;
  const cy = topY - house.roofHeight * 0.65 - house.chimneyHeight;

  // Chimney behind/atop roof
  ctx.fillStyle = house.delivered ? '#d97706' : '#9f332c';
  roundRectPath(
    ctx,
    cx,
    cy,
    house.chimneyWidth,
    house.chimneyHeight + house.roofHeight * 0.65,
    4,
  );
  ctx.fill();

  // Brick/stone chimney cap with snow rim
  ctx.fillStyle = '#6e1f1b';
  roundRectPath(ctx, cx - 3, cy - 4, house.chimneyWidth + 6, 8, 3);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  roundRectPath(ctx, cx - 3, cy - 6, house.chimneyWidth + 6, 4, 2);
  ctx.fill();

  // Smoke puffs or celebration glow from chimney
  const chimCenterX = cx + house.chimneyWidth / 2;
  if (!house.delivered) {
    for (let i = 0; i < 3; i++) {
      const p = ((time * 0.6 + house.smokePhase + i * 0.33) % 1);
      const px = chimCenterX + Math.sin(p * 5 + i) * 7;
      const py = cy - 10 - p * 32;
      const r = 5 + p * 7;
      ctx.fillStyle = `rgba(240, 248, 255, ${(1 - p) * 0.45})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bright cheerful target ring & floating gift cue above target chimney
    const pulse = 0.5 + 0.5 * Math.sin(time * 5 + house.id);
    ctx.strokeStyle = `rgba(255, 221, 74, ${0.45 + pulse * 0.45})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(chimCenterX, cy - 5, house.chimneyWidth * 0.72 + pulse * 4, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Delivered badge!
    const popScale = house.celebrationTimer > 0 ? 1 + house.celebrationTimer * 0.25 : 1;
    ctx.save();
    ctx.translate(chimCenterX, cy - 22);
    ctx.scale(popScale, popScale);
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✓', 0, 1);
    ctx.restore();
  }

  // House body
  ctx.fillStyle = house.wallColor;
  roundRectPath(ctx, sx, topY, house.width, house.height, 4);
  ctx.fill();

  // Trim / vertical accents
  ctx.fillStyle = house.trimColor;
  ctx.fillRect(sx, topY, 6, house.height);
  ctx.fillRect(sx + house.width - 6, topY, 6, house.height);

  // Cozy front door
  const doorW = Math.min(20, house.width * 0.2);
  const doorH = Math.min(30, house.height * 0.46);
  const doorX = sx + house.width * 0.2;
  const doorY = baseY - doorH;
  ctx.fillStyle = '#7c2d12';
  roundRectPath(ctx, doorX, doorY, doorW, doorH, 4);
  ctx.fill();
  // Wreath on door
  ctx.strokeStyle = '#16a34a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(doorX + doorW / 2, doorY + 10, 4.5, 0, Math.PI * 2);
  ctx.stroke();

  // Warm glowing windows
  const winCount = house.windowsLit.length;
  for (let i = 0; i < winCount; i++) {
    const wx = sx + house.width * (0.48 + i * 0.22);
    const wy = topY + house.height * 0.28;
    if (wx + 18 > sx + house.width - 10) continue;
    const isLit = house.delivered || house.windowsLit[i];
    ctx.fillStyle = isLit ? '#fde047' : '#334155';
    roundRectPath(ctx, wx, wy, 18, 20, 3);
    ctx.fill();
    ctx.strokeStyle = '#fff8eb';
    ctx.lineWidth = 2;
    ctx.strokeRect(wx, wy, 18, 20);
    ctx.beginPath();
    ctx.moveTo(wx + 9, wy);
    ctx.lineTo(wx + 9, wy + 20);
    ctx.moveTo(wx, wy + 10);
    ctx.lineTo(wx + 18, wy + 10);
    ctx.stroke();
  }

  // Roof
  ctx.beginPath();
  if (house.roofStyle === 'hip') {
    ctx.moveTo(sx - 8, topY + 2);
    ctx.lineTo(sx + 18, topY - house.roofHeight);
    ctx.lineTo(sx + house.width - 18, topY - house.roofHeight);
    ctx.lineTo(sx + house.width + 8, topY + 2);
  } else {
    ctx.moveTo(sx - 10, topY + 2);
    ctx.lineTo(sx + house.width / 2, topY - house.roofHeight);
    ctx.lineTo(sx + house.width + 10, topY + 2);
  }
  ctx.closePath();
  ctx.fillStyle = house.roofColor;
  ctx.fill();

  // Snow cap along roof edge
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (house.roofStyle === 'hip') {
    ctx.moveTo(sx - 8, topY + 1);
    ctx.lineTo(sx + 18, topY - house.roofHeight);
    ctx.lineTo(sx + house.width - 18, topY - house.roofHeight);
    ctx.lineTo(sx + house.width + 8, topY + 1);
  } else {
    ctx.moveTo(sx - 10, topY + 1);
    ctx.lineTo(sx + house.width / 2, topY - house.roofHeight);
    ctx.lineTo(sx + house.width + 10, topY + 1);
  }
  ctx.stroke();

  // Twinkling colorful Christmas lights under roof eave!
  const numBulbs = Math.max(5, Math.floor(house.width / 16));
  for (let i = 0; i < numBulbs; i++) {
    const bx = sx - 2 + (i / (numBulbs - 1)) * (house.width + 4);
    const sag = Math.sin((i / (numBulbs - 1)) * Math.PI) * 3;
    const by = topY + 5 + sag;
    const color = house.lightPalette[i % house.lightPalette.length] ?? '#fde047';
    const glow =
      0.55 +
      0.45 * Math.sin(time * 5.5 + i * 0.9 + house.id * 1.7);
    ctx.fillStyle = color;
    ctx.globalAlpha = house.delivered ? 1 : glow;
    ctx.beginPath();
    ctx.arc(bx, by, house.delivered ? 3.5 : 2.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw floating target gift above smoke so it's always crisp
  if (!house.delivered) {
    ctx.globalAlpha = 1;
    const bob = Math.sin(time * 4 + house.id) * 4;
    const gy = cy - 26 + bob;
    const glow = ctx.createRadialGradient(chimCenterX, gy - 5, 2, chimCenterX, gy - 5, 16);
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
    glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(chimCenterX, gy - 5, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🎁', chimCenterX, gy);
  }
  ctx.restore();
}

function drawObstacle(
  ctx: CanvasRenderingContext2D,
  obs: Obstacle,
  sx: number,
  laneYs: [number, number, number],
  groundY: number,
  time: number,
): void {
  ctx.save();
  if (obs.hit) {
    ctx.globalAlpha = 0.45;
  }

  const centerX = sx + obs.width / 2;
  const bob = Math.sin(time * 3 + obs.bobPhase) * 6;

  if (obs.kind === 'tree') {
    // Giant decorated spruce tree blocking LOW & MID
    const topY = laneYs[1] - 34;
    const trunkW = 16;
    ctx.fillStyle = '#6d4c2f';
    ctx.fillRect(centerX - trunkW / 2, groundY - 28, trunkW, 30);

    const tiers = 4;
    const treeH = groundY - 22 - topY;
    for (let t = 0; t < tiers; t++) {
      const y0 = topY + (t / tiers) * (treeH * 0.65);
      const y1 = topY + ((t + 1.35) / tiers) * treeH;
      const halfW = 18 + t * 14;
      ctx.beginPath();
      ctx.moveTo(centerX, y0);
      ctx.lineTo(centerX + halfW, Math.min(groundY - 12, y1));
      ctx.lineTo(centerX - halfW, Math.min(groundY - 12, y1));
      ctx.closePath();
      ctx.fillStyle = t % 2 === 0 ? '#15803d' : '#16a34a';
      ctx.fill();
    }

    // Colorful ornaments
    const colors = ['#ef4444', '#facc15', '#38bdf8', '#f472b6'];
    for (let i = 0; i < 8; i++) {
      const oy = topY + 28 + i * ((treeH - 42) / 8);
      const spread = 8 + (i / 8) * 32;
      const ox = centerX + Math.sin(i * 2.3) * spread;
      ctx.fillStyle = colors[i % colors.length] ?? '#facc15';
      ctx.beginPath();
      ctx.arc(ox, oy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Star on top
    drawStar(ctx, centerX, topY - 4, 10, '#fde047', time * 2);
  } else if (obs.kind === 'spire') {
    // Festive Clocktower / Radio Spire blocking LOW & MID
    const topY = laneYs[1] - 36;
    const towerW = 36;
    ctx.fillStyle = '#94a3b8';
    roundRectPath(ctx, centerX - towerW / 2, topY + 46, towerW, groundY - (topY + 46), 4);
    ctx.fill();

    // Candy-striped spire tip
    ctx.beginPath();
    ctx.moveTo(centerX, topY);
    ctx.lineTo(centerX + 22, topY + 50);
    ctx.lineTo(centerX - 22, topY + 50);
    ctx.closePath();
    ctx.fillStyle = '#e11d48';
    ctx.fill();

    // Glowing clock face
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(centerX, topY + 74, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Hands near midnight!
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(centerX, topY + 74);
    ctx.lineTo(centerX, topY + 64);
    ctx.moveTo(centerX, topY + 74);
    ctx.lineTo(centerX - 4, topY + 66);
    ctx.stroke();

    // Blinking beacon on top
    const blink = 0.5 + 0.5 * Math.sin(time * 8);
    ctx.fillStyle = `rgba(255, 80, 80, ${0.5 + blink * 0.5})`;
    ctx.beginPath();
    ctx.arc(centerX, topY, 6 + blink * 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (obs.kind === 'cloud') {
    // Grumpy Thunder Snowcloud blocking HIGH & MID
    const yMid = (laneYs[0] + laneYs[1]) * 0.5 + bob;
    const r = 34;
    ctx.fillStyle = '#4c1d95';
    const puffs = [
      [-28, 12, 26],
      [0, -14, r],
      [30, 8, 26],
      [-10, 24, 24],
      [18, 24, 24],
    ] as const;
    for (const [dx, dy, pr] of puffs) {
      ctx.beginPath();
      ctx.arc(centerX + dx, yMid + dy, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#6d28d9';
    ctx.beginPath();
    ctx.arc(centerX, yMid - 4, 28, 0, Math.PI * 2);
    ctx.fill();

    // Grumpy eyebrows & glowing eyes
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(centerX - 10, yMid + 2, 3.5, 0, Math.PI * 2);
    ctx.arc(centerX + 10, yMid + 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(centerX - 16, yMid - 5);
    ctx.lineTo(centerX - 5, yMid - 1);
    ctx.moveTo(centerX + 16, yMid - 5);
    ctx.lineTo(centerX + 5, yMid - 1);
    ctx.stroke();

    // Zigzag lightning bolt below cloud
    if (Math.sin(time * 9 + obs.id) > -0.2) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(centerX - 4, yMid + 36);
      ctx.lineTo(centerX - 12, yMid + 54);
      ctx.lineTo(centerX + 2, yMid + 54);
      ctx.lineTo(centerX - 6, yMid + 74);
      ctx.stroke();
    }
  } else if (obs.kind === 'balloon') {
    // Festive Candy-Striped Parade Balloon blocking HIGH & MID
    const yMid = (laneYs[0] + laneYs[1]) * 0.5 + bob;
    const rx = 34;
    const ry = 46;

    // Basket ropes & basket
    ctx.strokeStyle = '#fcd34d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(centerX - 14, yMid + ry - 6);
    ctx.lineTo(centerX - 10, yMid + ry + 16);
    ctx.moveTo(centerX + 14, yMid + ry - 6);
    ctx.lineTo(centerX + 10, yMid + ry + 16);
    ctx.stroke();
    ctx.fillStyle = '#b45309';
    roundRectPath(ctx, centerX - 13, yMid + ry + 14, 26, 16, 4);
    ctx.fill();

    // Envelope
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.ellipse(centerX, yMid, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(centerX, yMid, rx * 0.55, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(centerX, yMid, rx * 0.22, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (obs.kind === 'owls') {
    // Startled Snowy Owl Flock in HIGH lane
    const yHigh = laneYs[0] + bob * 0.8;
    const offsets = [
      [-18, -12],
      [14, 4],
      [-6, 18],
    ] as const;
    offsets.forEach(([ox, oy], idx) => {
      const flap = Math.sin(time * 12 + idx * 1.4) * 10;
      const x = centerX + ox;
      const y = yHigh + oy;
      // Wings
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 16, y - flap);
      ctx.quadraticCurveTo(x, y - 6, x + 16, y - flap);
      ctx.stroke();
      // Body
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath();
      ctx.ellipse(x, y, 10, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      // Festive scarf
      ctx.fillStyle = idx % 2 === 0 ? '#ef4444' : '#22c55e';
      ctx.fillRect(x - 9, y + 3, 18, 4);
      // Big amber eyes
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(x - 4, y - 3, 2.8, 0, Math.PI * 2);
      ctx.arc(x + 4, y - 3, 2.8, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (obs.kind === 'garland') {
    // Candy-Cane Sky Banners blocking HIGH and LOW, leaving MID open!
    const drawBanner = (yCenter: number, text: string) => {
      ctx.fillStyle = '#dc2626';
      roundRectPath(ctx, sx, yCenter - 22, obs.width, 44, 12);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 10]);
      roundRectPath(ctx, sx + 2, yCenter - 20, obs.width - 4, 40, 10);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fef08a';
      ctx.font = '800 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, centerX, yCenter);
    };
    drawBanner(laneYs[0], 'NO FLY ZONE');
    drawBanner(laneYs[2], 'TINSEL ZONE');

    // Friendly green arrow in MID gap
    ctx.fillStyle = 'rgba(74, 222, 128, 0.22)';
    roundRectPath(ctx, sx + 4, laneYs[1] - 24, obs.width - 8, 48, 12);
    ctx.fill();
    ctx.fillStyle = '#86efac';
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FLY MID ✓', centerX, laneYs[1]);
  }

  ctx.restore();
}

function drawDropGuide(ctx: CanvasRenderingContext2D, state: RenderState): void {
  const { sleighX, sleighY, speedPxPerSec, groundY } = state;
  ctx.save();
  const startX = sleighX - 6;
  const startY = sleighY + 14;
  const vx = speedPxPerSec * 0.24;
  let vy = 40;
  const g = 520;

  ctx.fillStyle = 'rgba(255, 224, 102, 0.35)';
  let px = startX;
  let py = startY;
  const step = 0.065;
  for (let i = 0; i < 16; i++) {
    px += vx * step;
    vy += g * step;
    py += vy * step;
    if (py >= groundY - 6) break;
    ctx.beginPath();
    ctx.arc(px, py, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGift(ctx: CanvasRenderingContext2D, gift: Gift, sx: number): void {
  ctx.save();
  ctx.translate(sx, gift.y);
  ctx.rotate(gift.rotation);

  // Cute candy-striped parachute while falling
  if (gift.active && gift.age > 0.08) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-10, -22);
    ctx.lineTo(-4, -8);
    ctx.moveTo(10, -22);
    ctx.lineTo(4, -8);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -22, 13, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = '#ef4444';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -22, 6, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
  }

  // Gift box
  const size = 18;
  ctx.fillStyle = gift.boxColor;
  roundRectPath(ctx, -size / 2, -size / 2, size, size, 3);
  ctx.fill();

  // Ribbon
  ctx.fillStyle = gift.ribbonColor;
  ctx.fillRect(-2.5, -size / 2, 5, size);
  ctx.fillRect(-size / 2, -2.5, size, 5);

  // Bow
  ctx.beginPath();
  ctx.ellipse(-4, -size / 2 - 2, 4, 2.5, -0.3, 0, Math.PI * 2);
  ctx.ellipse(4, -size / 2 - 2, 4, 2.5, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSleighAndReindeer(
  ctx: CanvasRenderingContext2D,
  state: RenderState,
): void {
  const { sleighX, sleighY, sleighVy, time, speedMode, stunTimer, shoutFlash } =
    state;

  const tilt = Math.max(-0.28, Math.min(0.28, sleighVy * 0.00075));
  const wobble = stunTimer > 0 ? Math.sin(time * 28) * 0.16 : 0;

  ctx.save();
  ctx.translate(sleighX, sleighY);
  ctx.rotate(tilt + wobble);

  // Speed magic trail behind sleigh
  if (speedMode === 'dash' || shoutFlash > 0) {
    ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(-44 - i * 14, Math.sin(time * 16 + i) * 5, 5 - i, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Golden reins connecting sleigh to reindeer team
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(22, 4);
  ctx.quadraticCurveTo(52, 10, 128, -2);
  ctx.stroke();

  // 3 Animated Reindeer (back to front, Rudolph leads!)
  const reindeerPositions = [
    { x: 64, y: 4, isRudolph: false, phase: 0 },
    { x: 96, y: -3, isRudolph: false, phase: 1.4 },
    { x: 130, y: 2, isRudolph: true, phase: 2.8 },
  ];

  for (const r of reindeerPositions) {
    const gallop = Math.sin(time * (speedMode === 'dash' ? 17 : 11) + r.phase);
    const ry = r.y + gallop * 3;
    ctx.save();
    ctx.translate(r.x, ry);

    // Legs
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7, 6);
    ctx.lineTo(-10 - gallop * 6, 16);
    ctx.moveTo(6, 6);
    ctx.lineTo(10 + gallop * 6, 16);
    ctx.stroke();

    // Body
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.ellipse(0, 2, 13, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Festive collar + bell
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(7, -3);
    ctx.lineTo(10, 6);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(10, 6, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Neck & head
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.ellipse(12, -6, 6.5, 5, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Antlers
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(10, -10);
    ctx.lineTo(7, -18);
    ctx.moveTo(8, -14);
    ctx.lineTo(13, -17);
    ctx.stroke();

    // Eye
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(14, -7, 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Rudolph's glowing red nose!
    if (r.isRudolph) {
      const noseGlow = 0.7 + 0.3 * Math.sin(time * 8);
      const glow = ctx.createRadialGradient(19, -5, 1, 19, -5, 15);
      glow.addColorStop(0, `rgba(255, 50, 70, ${noseGlow})`);
      glow.addColorStop(1, 'rgba(255, 50, 70, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(19, -5, 15, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ff2a4b';
      ctx.beginPath();
      ctx.arc(18.5, -5, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Sleigh runners (golden)
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-34, 16);
  ctx.lineTo(24, 16);
  ctx.quadraticCurveTo(34, 16, 36, 8);
  ctx.stroke();

  // Toy Sack in back of sleigh
  ctx.fillStyle = '#9a3412';
  ctx.beginPath();
  ctx.ellipse(-18, -4, 13, 14, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(-25, -16, 8, 8);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-16, -18, 8, 8);

  // Santa sitting in sleigh!
  // Body
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(-2, -6, 11, 0, Math.PI * 2);
  ctx.fill();
  // Head
  ctx.fillStyle = '#fed7aa';
  ctx.beginPath();
  ctx.arc(0, -17, 7, 0, Math.PI * 2);
  ctx.fill();
  // Fluffy beard
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(2, -14, 6.5, 0, Math.PI);
  ctx.fill();
  // Santa hat
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.moveTo(-7, -21);
  ctx.lineTo(0, -32);
  ctx.lineTo(7, -21);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  roundRectPath(ctx, -8, -23, 16, 4.5, 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -32, 3, 0, Math.PI * 2);
  ctx.fill();

  // Santa's Megaphone!
  ctx.save();
  ctx.translate(8, -16);
  ctx.fillStyle = shoutFlash > 0 ? '#fde047' : '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(0, -2);
  ctx.lineTo(14, -8);
  ctx.lineTo(14, 4);
  ctx.lineTo(0, 1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  if (shoutFlash > 0) {
    ctx.strokeStyle = `rgba(254, 240, 138, ${shoutFlash})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(16, -2, 6, -0.7, 0.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(19, -2, 11, -0.7, 0.7);
    ctx.stroke();
  }
  ctx.restore();

  // Sleigh body (bright glossy red with gold trim)
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.moveTo(-34, -4);
  ctx.lineTo(-28, 12);
  ctx.lineTo(24, 12);
  ctx.quadraticCurveTo(34, 4, 26, -6);
  ctx.lineTo(8, -6);
  ctx.lineTo(2, 2);
  ctx.lineTo(-20, 2);
  ctx.lineTo(-26, -8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Stun stars if bonked
  if (stunTimer > 0) {
    for (let i = 0; i < 3; i++) {
      const a = time * 8 + (i * Math.PI * 2) / 3;
      drawStar(ctx, Math.cos(a) * 18, -32 + Math.sin(a) * 6, 6, '#fde047', time * 5);
    }
  }

  ctx.restore();

  // Speech bubbles drawn un-tilted for crisp readability!
  if (state.santaBubble) {
    drawSpeechBubble(
      ctx,
      sleighX - 4,
      sleighY - 56,
      state.santaBubble.text,
      '#fef08a',
      '#7f1d1d',
      state.santaBubble.timer / state.santaBubble.maxTimer,
    );
  }
  if (state.reindeerBubble) {
    drawSpeechBubble(
      ctx,
      sleighX + 112,
      sleighY - 40,
      state.reindeerBubble.text,
      '#e0f2fe',
      '#0f172a',
      state.reindeerBubble.timer / state.reindeerBubble.maxTimer,
    );
  }
}

function drawSpeechBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  bg: string,
  fg: string,
  lifeRatio: number,
): void {
  ctx.save();
  ctx.globalAlpha = Math.min(1, lifeRatio * 3.5);
  ctx.font = '800 12px system-ui, sans-serif';
  const metrics = ctx.measureText(text);
  const w = Math.min(220, metrics.width + 20);
  const h = 26;
  const bx = Math.max(8, x - w / 2);
  const by = Math.max(10, y - h);

  ctx.fillStyle = bg;
  roundRectPath(ctx, bx, by, w, h, 11);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Pointer tail
  ctx.beginPath();
  ctx.moveTo(bx + w * 0.44, by + h - 1);
  ctx.lineTo(bx + w * 0.5, by + h + 7);
  ctx.lineTo(bx + w * 0.56, by + h - 1);
  ctx.closePath();
  ctx.fillStyle = bg;
  ctx.fill();

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + w / 2, by + h / 2 + 0.5, w - 12);
  ctx.restore();
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  worldX: number,
): void {
  for (const p of particles) {
    const sx = p.x - worldX;
    ctx.save();
    ctx.globalAlpha = p.alpha * (p.life / p.maxLife);
    ctx.translate(sx, p.y);
    ctx.rotate(p.rotation);
    if (p.shape === 'star') {
      drawStar(ctx, 0, 0, p.size, p.color, 0);
    } else if (p.shape === 'confetti') {
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawFloatingTexts(
  ctx: CanvasRenderingContext2D,
  texts: FloatingText[],
  worldX: number,
): void {
  ctx.save();
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const ft of texts) {
    const sx = ft.x - worldX;
    const alpha = Math.min(1, (ft.life / ft.maxLife) * 2);
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.strokeText(ft.text, sx, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, sx, ft.y);
  }
  ctx.restore();
}

function drawRightEdgeWarnings(
  ctx: CanvasRenderingContext2D,
  state: RenderState,
): void {
  const { width, worldX, laneYs, upcomingNotices, obstacles, time } = state;
  // Show spatial edge indicator only while the obstacle is still off-screen to the right
  ctx.save();
  for (const notice of upcomingNotices) {
    if (notice.type !== 'obstacle') continue;
    const obs = obstacles.find((o) => o.id === notice.id);
    if (!obs) continue;
    const obsScreenX = obs.x - worldX;
    if (obsScreenX < width || obsScreenX > width + 360) continue;

    const pulse = 0.65 + 0.35 * Math.sin(time * 10);
    // Highlight blocked lanes on the right edge
    for (const lane of notice.blockedLanes ?? []) {
      const y = laneYs[lane];
      ctx.fillStyle = `rgba(239, 68, 68, ${0.75 * pulse})`;
      roundRectPath(ctx, width - 86, y - 16, 76, 32, 10);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${notice.emoji} BLOCKED`, width - 48, y);
    }

    // Highlight safe target lane if known
    if (notice.targetLane !== undefined) {
      const sy = laneYs[notice.targetLane];
      ctx.fillStyle = `rgba(34, 197, 94, ${0.88 * pulse})`;
      roundRectPath(ctx, width - 86, sy - 15, 76, 30, 10);
      ctx.fill();
      ctx.fillStyle = '#052e16';
      ctx.font = '900 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`SAFE ✓`, width - 48, sy);
    }
  }
  ctx.restore();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  rot: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const px = Math.cos(angle) * rad;
    const py = Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}
