import { sound } from './audio';
import { renderGame } from './renderer';
import type {
  CommandType,
  FloatingText,
  GamePhase,
  GameStats,
  Gift,
  House,
  Lane,
  Obstacle,
  ObstacleKind,
  ObstacleSpec,
  Particle,
  Snowflake,
  SpeechBubble,
  SpeedMode,
  UpcomingNotice,
} from './types';

const GOAL_PRESENTS = 12;
const TOTAL_TIME_SECONDS = 75;

const SPEED_PX: Record<SpeedMode, number> = {
  slow: 145,
  cruise: 230,
  dash: 340,
};

const OBSTACLE_SPECS: Record<ObstacleKind, ObstacleSpec> = {
  tree: {
    kind: 'tree',
    label: 'Giant Spruce Tree',
    emoji: '🎄',
    blockedLanes: [1, 2],
    recommendedAction: 'SHOUT "UP!" → Fly HIGH',
    safeLaneHint: 'HIGH',
  },
  spire: {
    kind: 'spire',
    label: 'Clocktower Spire',
    emoji: '🕰️',
    blockedLanes: [1, 2],
    recommendedAction: 'SHOUT "UP!" → Fly HIGH',
    safeLaneHint: 'HIGH',
  },
  cloud: {
    kind: 'cloud',
    label: 'Thunder Snowcloud',
    emoji: '⛈️',
    blockedLanes: [0, 1],
    recommendedAction: 'SHOUT "DOWN!" → Fly LOW',
    safeLaneHint: 'LOW',
  },
  balloon: {
    kind: 'balloon',
    label: 'Parade Balloon',
    emoji: '🎈',
    blockedLanes: [0, 1],
    recommendedAction: 'SHOUT "DOWN!" → Fly LOW',
    safeLaneHint: 'LOW',
  },
  owls: {
    kind: 'owls',
    label: 'Startled Owl Flock',
    emoji: '🦉',
    blockedLanes: [0],
    recommendedAction: 'SHOUT "DOWN!" → MID or LOW',
    safeLaneHint: 'MID / LOW',
  },
  garland: {
    kind: 'garland',
    label: 'Tinsel Sky Banners',
    emoji: '🎀',
    blockedLanes: [0, 2],
    recommendedAction: 'AIM FOR "MID" LANE!',
    safeLaneHint: 'MID',
  },
};

const HOUSE_PALETTES = [
  { wall: '#e11d48', roof: '#1e293b', trim: '#fecdd3' },
  { wall: '#0d9488', roof: '#7f1d1d', trim: '#ccfbf1' },
  { wall: '#d97706', roof: '#1e3a8a', trim: '#fef3c7' },
  { wall: '#2563eb', roof: '#991b1b', trim: '#dbeafe' },
  { wall: '#9333ea', roof: '#0f172a', trim: '#f3e8ff' },
  { wall: '#b45309', roof: '#14532d', trim: '#fde68a' },
];

const LIGHT_PALETTES = [
  ['#fde047', '#ef4444', '#22c55e', '#38bdf8'],
  ['#f472b6', '#fde047', '#a78bfa', '#34d399'],
  ['#fb923c', '#facc15', '#f87171', '#ffffff'],
];

const GIFT_COLORS = [
  { box: '#ef4444', ribbon: '#fde047' },
  { box: '#22c55e', ribbon: '#ef4444' },
  { box: '#38bdf8', ribbon: '#ffffff' },
  { box: '#a855f7', ribbon: '#fde047' },
  { box: '#f59e0b', ribbon: '#ec4899' },
];

const SANTA_LINES: Record<CommandType, string[]> = {
  up: ['CLIMB, RUDOLPH!', 'UP! UP! UP!', 'PULL UP, TEAM!'],
  down: ['DIVE, DASHER!', 'DOWN WE GO!', 'LOWER, REINDEER!'],
  faster: ['MUSH! FASTER!', 'TURBO HOOVES!', 'ON DASHER, GO!'],
  slower: ['WHOA THERE!', 'EASY, PRANCER!', 'STEADY NOW!'],
  drop: ['HO HO—DROP!', 'SPECIAL DELIVERY!', 'BOMBS AWAY, GIFT!'],
};

const REINDEER_OK_LINES: Record<CommandType, string[]> = {
  up: ['Climbing, Boss!', 'Watch the beard!', 'Aye aye, Santa!'],
  down: ['Diving low!', 'Hold onto your hat!', 'Wheee!'],
  faster: ['Nose at 100%!', 'Zoomies engaged!', 'Supersonic sleigh!'],
  slower: ['Hoof brakes on!', 'Taking it easy!', 'Nice & steady!'],
  drop: ['Down the chute!', 'Parcel away!', 'Hope they asked for socks!'],
};

const BONK_LINES = [
  'Did you ignore the elf?!',
  'Backseat driving!!',
  'Watch where you steer us!',
  'Ow! My antlers!',
];

const MISS_LINES = [
  'Landed in a snowdrift!',
  'Too early, Santa!',
  'Missed the chimney!',
];

export interface HudSnapshot {
  phase: GamePhase;
  stats: GameStats;
  currentLane: Lane;
  speedMode: SpeedMode;
  upcomingNotices: UpcomingNotice[];
  lastReaction: string;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)] as T;
}

export class BackseatGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snap: HudSnapshot) => void;

  private width = 960;
  private height = 540;
  private dpr = 1;

  private phase: GamePhase = 'title';
  private time = 0;
  private worldX = 0;
  private sleighX = 160;
  private sleighY = 200;
  private sleighVy = 0;
  private targetLane: Lane = 1;
  private speedMode: SpeedMode = 'cruise';
  private stunTimer = 0;
  private shoutFlash = 0;
  private dropCooldown = 0;

  private timeRemaining = TOTAL_TIME_SECONDS;
  private delivered = 0;
  private giftsDropped = 0;
  private obstaclesHit = 0;
  private commandsGiven = 0;
  private voiceCommands = 0;
  private lastTickWholeSecond = TOTAL_TIME_SECONDS;
  private lastReaction = 'Waiting for Santa’s orders!';

  private houses: House[] = [];
  private obstacles: Obstacle[] = [];
  private gifts: Gift[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private snowflakes: Snowflake[] = [];

  private nextHouseX = 320;
  private nextObstacleX = 860;
  private entityId = 1;

  private santaBubble: SpeechBubble | null = null;
  private reindeerBubble: SpeechBubble | null = null;

  private rafId = 0;
  private lastFrameMs = 0;
  private hudSyncAccumulator = 0;

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snap: HudSnapshot) => void,
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not acquire 2D context');
    this.ctx = ctx;
    this.onHudUpdate = onHudUpdate;

    this.resize();
    this.initSnow();
    this.resetWorld();
  }

  public startLoop(): void {
    this.lastFrameMs = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000));
      this.lastFrameMs = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(frame);
    };
    this.rafId = requestAnimationFrame(frame);
  }

  public destroy(): void {
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(320, Math.floor(rect.width));
    this.height = Math.max(300, Math.floor(rect.height));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    this.sleighX = Math.max(92, Math.min(185, this.width * 0.17));
    if (this.phase === 'title') {
      this.sleighY = this.getLaneYs()[this.targetLane];
    }
    this.initSnow();
  }

  public startGame(): void {
    this.resetWorld();
    this.phase = 'playing';
    sound.playBell();
    this.setSantaBubble('ON DASHER! LET’S FLY!');
    this.setReindeerBubble('Lead the way, Backseat Boss!');
    this.emitHud();
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public issueCommand(cmd: CommandType, viaVoice = false): void {
    if (this.phase !== 'playing') return;

    this.commandsGiven++;
    if (viaVoice) this.voiceCommands++;
    this.shoutFlash = 1;

    switch (cmd) {
      case 'up':
        if (this.targetLane > 0) {
          this.targetLane = (this.targetLane - 1) as Lane;
          sound.playClimb();
          this.setSantaBubble(pick(SANTA_LINES.up));
          this.setReindeerBubble(pick(REINDEER_OK_LINES.up));
          this.lastReaction = `Climbed to ${this.laneName(this.targetLane)} lane!`;
        } else {
          sound.playClimb();
          this.setSantaBubble('HIGHER?! WE’RE IN ORBIT!');
          this.setReindeerBubble('Already at HIGH lane, Boss!');
          this.lastReaction = 'Already in HIGH lane!';
        }
        break;

      case 'down':
        if (this.targetLane < 2) {
          this.targetLane = (this.targetLane + 1) as Lane;
          sound.playDive();
          this.setSantaBubble(pick(SANTA_LINES.down));
          this.setReindeerBubble(pick(REINDEER_OK_LINES.down));
          this.lastReaction = `Dived to ${this.laneName(this.targetLane)} lane!`;
        } else {
          sound.playDive();
          this.setSantaBubble('LOWER?! WE’LL HIT CHIMNEYS!');
          this.setReindeerBubble('Already at LOW lane, Boss!');
          this.lastReaction = 'Already in LOW lane!';
        }
        break;

      case 'faster':
        if (this.speedMode === 'slow') this.speedMode = 'cruise';
        else this.speedMode = 'dash';
        sound.playDash();
        this.setSantaBubble(pick(SANTA_LINES.faster));
        this.setReindeerBubble(pick(REINDEER_OK_LINES.faster));
        this.lastReaction = `Speed set to ${this.speedMode.toUpperCase()}!`;
        break;

      case 'slower':
        if (this.speedMode === 'dash') this.speedMode = 'cruise';
        else this.speedMode = 'slow';
        sound.playSlow();
        this.setSantaBubble(pick(SANTA_LINES.slower));
        this.setReindeerBubble(pick(REINDEER_OK_LINES.slower));
        this.lastReaction = `Speed set to ${this.speedMode.toUpperCase()}!`;
        break;

      case 'drop':
        if (this.dropCooldown > 0) return;
        this.dropCooldown = 0.24;
        this.spawnGift();
        sound.playDrop();
        this.setSantaBubble(pick(SANTA_LINES.drop));
        this.setReindeerBubble(pick(REINDEER_OK_LINES.drop));
        this.lastReaction = 'Dropped a present!';
        break;
    }

    this.emitHud();
  }

  private laneName(lane: Lane): string {
    return lane === 0 ? 'HIGH' : lane === 1 ? 'MID' : 'LOW';
  }

  private getGroundY(): number {
    return this.height - 34;
  }

  private getLaneYs(): [number, number, number] {
    const groundY = this.getGroundY();
    const skyTop = 44;
    const minLow = groundY - 152;
    const span = Math.max(120, minLow - skyTop);
    return [
      Math.round(skyTop + span * 0.14),
      Math.round(skyTop + span * 0.54),
      Math.round(skyTop + span * 0.94),
    ];
  }

  private initSnow(): void {
    const count = Math.min(80, Math.floor((this.width * this.height) / 9000));
    this.snowflakes = [];
    for (let i = 0; i < count; i++) {
      const layer = i % 3 === 0 ? 1 : 0;
      this.snowflakes.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        radius: layer === 1 ? 1.8 + Math.random() * 1.8 : 1 + Math.random() * 1.3,
        speedY: layer === 1 ? 38 + Math.random() * 28 : 18 + Math.random() * 18,
        speedX: -18 - Math.random() * 20,
        alpha: layer === 1 ? 0.85 : 0.5,
        layer,
      });
    }
  }

  private resetWorld(): void {
    this.worldX = 0;
    this.targetLane = 1;
    this.sleighY = this.getLaneYs()[1];
    this.sleighVy = 0;
    this.speedMode = 'cruise';
    this.stunTimer = 0;
    this.shoutFlash = 0;
    this.dropCooldown = 0;
    this.timeRemaining = TOTAL_TIME_SECONDS;
    this.lastTickWholeSecond = TOTAL_TIME_SECONDS;
    this.delivered = 0;
    this.giftsDropped = 0;
    this.obstaclesHit = 0;
    this.commandsGiven = 0;
    this.voiceCommands = 0;
    this.lastReaction = 'Shout commands to steer & drop gifts!';
    this.houses = [];
    this.obstacles = [];
    this.gifts = [];
    this.particles = [];
    this.floatingTexts = [];
    this.santaBubble = null;
    this.reindeerBubble = null;
    this.nextHouseX = 280;
    this.nextObstacleX = 880;
    this.populateAhead();
    this.emitHud();
  }

  private populateAhead(): void {
    const lookaheadHorizon = this.worldX + this.width + 1350;
    const scale = Math.min(1, Math.max(0.66, this.height / 500));

    while (this.nextHouseX < lookaheadHorizon) {
      const palette = pick(HOUSE_PALETTES);
      const width = 92 + Math.random() * 44;
      const height = (58 + Math.random() * 28) * scale;
      const roofHeight = (24 + Math.random() * 18) * scale;
      const styles = ['gable', 'hip', 'chalet', 'victorian'] as const;
      const chimneyWidth = 22;
      const chimneyOffsetX = 16 + Math.random() * (width - chimneyWidth - 32);

      this.houses.push({
        id: this.entityId++,
        x: this.nextHouseX,
        width,
        height,
        roofHeight,
        roofStyle: pick(styles),
        wallColor: palette.wall,
        roofColor: palette.roof,
        trimColor: palette.trim,
        lightPalette: pick(LIGHT_PALETTES),
        chimneyOffsetX,
        chimneyWidth,
        chimneyHeight: (16 + Math.random() * 10) * scale,
        delivered: false,
        celebrationTimer: 0,
        smokePhase: Math.random(),
        windowsLit: [Math.random() > 0.15, Math.random() > 0.25],
      });

      this.nextHouseX += width + 145 + Math.random() * 110;
    }

    const kinds: ObstacleKind[] = [
      'tree',
      'cloud',
      'balloon',
      'spire',
      'owls',
      'garland',
    ];
    while (this.nextObstacleX < lookaheadHorizon) {
      const kind = pick(kinds);
      const spec = OBSTACLE_SPECS[kind];
      const obsWidth = kind === 'garland' ? 105 : 74;

      this.obstacles.push({
        id: this.entityId++,
        x: this.nextObstacleX,
        width: obsWidth,
        kind,
        label: spec.label,
        emoji: spec.emoji,
        blockedLanes: [...spec.blockedLanes],
        recommendedAction: spec.recommendedAction,
        safeLaneHint: spec.safeLaneHint,
        hit: false,
        bobPhase: Math.random() * Math.PI * 2,
      });

      this.nextObstacleX += 460 + Math.random() * 210;
    }
  }

  private getCurrentSpeedPx(): number {
    if (this.stunTimer > 0) return SPEED_PX.slow * 0.72;
    return SPEED_PX[this.speedMode];
  }

  private spawnGift(): void {
    this.giftsDropped++;
    const colors = pick(GIFT_COLORS);
    this.gifts.push({
      id: this.entityId++,
      x: this.worldX + this.sleighX - 6,
      y: this.sleighY + 14,
      vx: this.getCurrentSpeedPx() * 0.24,
      vy: 40,
      rotation: 0,
      vr: (Math.random() - 0.5) * 2.5,
      boxColor: colors.box,
      ribbonColor: colors.ribbon,
      active: true,
      age: 0,
    });
  }

  private setSantaBubble(text: string): void {
    this.santaBubble = { text, timer: 1.65, maxTimer: 1.65 };
  }

  private setReindeerBubble(text: string): void {
    this.reindeerBubble = { text, timer: 1.9, maxTimer: 1.9 };
  }

  private update(dt: number): void {
    this.time += dt;

    // Snow always falls gently even on title/end screens
    const windSpeed = this.phase === 'playing' ? this.getCurrentSpeedPx() * 0.25 : 40;
    for (const f of this.snowflakes) {
      f.y += f.speedY * dt;
      f.x += (f.speedX - windSpeed * (f.layer === 1 ? 0.5 : 0.25)) * dt;
      if (f.y > this.height + 6) {
        f.y = -6;
        f.x = Math.random() * this.width;
      }
      if (f.x < -8) f.x = this.width + 8;
      if (f.x > this.width + 8) f.x = -8;
    }

    if (this.phase === 'title') {
      // Gentle scenic cruise on title screen
      this.worldX += 95 * dt;
      this.sleighY = this.getLaneYs()[1] + Math.sin(this.time * 2.2) * 8;
      this.populateAhead();
      this.pruneBehind();
      return;
    }

    if (this.phase !== 'playing') {
      this.updateParticlesAndTexts(dt);
      return;
    }

    // Active gameplay!
    if (this.dropCooldown > 0) this.dropCooldown = Math.max(0, this.dropCooldown - dt);
    if (this.stunTimer > 0) this.stunTimer = Math.max(0, this.stunTimer - dt);
    if (this.shoutFlash > 0) this.shoutFlash = Math.max(0, this.shoutFlash - dt * 2.8);

    if (this.santaBubble) {
      this.santaBubble.timer -= dt;
      if (this.santaBubble.timer <= 0) this.santaBubble = null;
    }
    if (this.reindeerBubble) {
      this.reindeerBubble.timer -= dt;
      if (this.reindeerBubble.timer <= 0) this.reindeerBubble = null;
    }

    // Countdown timer
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    const wholeSec = Math.ceil(this.timeRemaining);
    if (wholeSec < this.lastTickWholeSecond && wholeSec <= 10 && wholeSec > 0) {
      sound.playTickUrgent();
    }
    this.lastTickWholeSecond = wholeSec;

    if (this.timeRemaining <= 0) {
      this.phase = 'lost';
      sound.playLose();
      this.emitHud();
      return;
    }

    // Move sleigh forward & spring smoothly to target lane
    const speed = this.getCurrentSpeedPx();
    this.worldX += speed * dt;

    const laneYs = this.getLaneYs();
    const targetY = laneYs[this.targetLane] + Math.sin(this.time * 4.2) * 4;
    const dy = targetY - this.sleighY;
    this.sleighVy += (dy * 55 - this.sleighVy * 11) * dt;
    this.sleighY += this.sleighVy * dt;

    this.populateAhead();
    this.updateObstacles(laneYs);
    this.updateGifts(dt);
    this.updateParticlesAndTexts(dt);

    for (const h of this.houses) {
      if (h.celebrationTimer > 0) {
        h.celebrationTimer = Math.max(0, h.celebrationTimer - dt);
      }
    }

    this.pruneBehind();

    this.hudSyncAccumulator += dt;
    if (this.hudSyncAccumulator >= 0.08) {
      this.hudSyncAccumulator = 0;
      this.emitHud();
    }
  }

  private updateObstacles(laneYs: [number, number, number]): void {
    const sleighWorldX = this.worldX + this.sleighX;
    // Collision covers sleigh + reindeer nose span
    const sleighLeft = sleighWorldX - 24;
    const sleighRight = sleighWorldX + 122;

    // Determine which lane(s) the sleigh currently occupies
    const currentLane: Lane =
      Math.abs(this.sleighY - laneYs[0]) < Math.abs(this.sleighY - laneYs[1])
        ? 0
        : Math.abs(this.sleighY - laneYs[1]) < Math.abs(this.sleighY - laneYs[2])
          ? 1
          : 2;

    for (const obs of this.obstacles) {
      if (obs.hit) continue;
      const obsLeft = obs.x + 10;
      const obsRight = obs.x + obs.width - 10;
      if (sleighRight > obsLeft && sleighLeft < obsRight) {
        if (obs.blockedLanes.includes(currentLane)) {
          obs.hit = true;
          this.obstaclesHit++;
          this.stunTimer = 1.5;
          this.timeRemaining = Math.max(0, this.timeRemaining - 2);
          sound.playBonk();
          this.setReindeerBubble(pick(BONK_LINES));
          this.lastReaction = `Bonked into ${obs.label}! (-2s)`;
          this.spawnExplosion(
            sleighWorldX + 60,
            this.sleighY,
            ['#fde047', '#ef4444', '#ffffff'],
            16,
            'star',
          );
          this.floatingTexts.push({
            x: sleighWorldX + 45,
            y: this.sleighY - 24,
            vy: -36,
            text: `BONK! -2s`,
            color: '#fca5a5',
            life: 1.2,
            maxLife: 1.2,
          });
          this.emitHud();
        }
      }
    }
  }

  private updateGifts(dt: number): void {
    const groundY = this.getGroundY();

    for (const gift of this.gifts) {
      if (!gift.active) continue;
      gift.age += dt;
      gift.vy += 520 * dt;
      gift.x += gift.vx * dt;
      gift.y += gift.vy * dt;
      gift.rotation += gift.vr * dt;

      // Check chimney hits
      for (const house of this.houses) {
        if (house.delivered) continue;
        const chimCenterX = house.x + house.chimneyOffsetX + house.chimneyWidth / 2;
        const chimTopY =
          groundY +
          4 -
          house.height -
          house.roofHeight * 0.65 -
          house.chimneyHeight;

        const dx = Math.abs(gift.x - chimCenterX);
        const hitRadius = house.chimneyWidth * 0.5 + 18;
        if (dx <= hitRadius && gift.y >= chimTopY - 8 && gift.y <= chimTopY + 34) {
          gift.active = false;
          house.delivered = true;
          house.celebrationTimer = 1.4;
          this.delivered++;
          sound.playChimneyScore();
          this.lastReaction = `Delivered ${this.delivered}/${GOAL_PRESENTS}!`;

          this.spawnExplosion(
            chimCenterX,
            chimTopY - 6,
            ['#fde047', '#22c55e', '#ef4444', '#38bdf8', '#f472b6'],
            24,
            'confetti',
          );
          this.floatingTexts.push({
            x: chimCenterX,
            y: chimTopY - 24,
            vy: -42,
            text: `HO HO! +1 (${this.delivered}/${GOAL_PRESENTS})`,
            color: '#fde047',
            life: 1.35,
            maxLife: 1.35,
          });

          if (this.delivered >= GOAL_PRESENTS) {
            this.phase = 'won';
            sound.playWin();
          }
          this.emitHud();
          break;
        }
      }

      if (gift.active && gift.y >= groundY) {
        gift.active = false;
        sound.playMiss();
        this.setReindeerBubble(pick(MISS_LINES));
        this.spawnExplosion(
          gift.x,
          groundY - 4,
          ['#ffffff', '#bae6fd', '#e2e8f0'],
          10,
          'circle',
        );
        this.floatingTexts.push({
          x: gift.x,
          y: groundY - 18,
          vy: -26,
          text: 'POOF! Snowdrift',
          color: '#e0f2fe',
          life: 0.9,
          maxLife: 0.9,
        });
      }
    }

    this.gifts = this.gifts.filter((g) => g.active);
  }

  private updateParticlesAndTexts(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt;
      p.vy += 260 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vr * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const ft of this.floatingTexts) {
      ft.life -= dt;
      ft.y += ft.vy * dt;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);
  }

  private spawnExplosion(
    x: number,
    y: number,
    colors: string[],
    count: number,
    shape: Particle['shape'],
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI + Math.random() * Math.PI * 1.4;
      const speed = 70 + Math.random() * 190;
      const life = 0.55 + Math.random() * 0.6;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        size: shape === 'confetti' ? 7 + Math.random() * 5 : 4 + Math.random() * 4,
        color: pick(colors),
        alpha: 1,
        life,
        maxLife: life,
        shape,
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 10,
      });
    }
  }

  private pruneBehind(): void {
    const cutoff = this.worldX - 320;
    this.houses = this.houses.filter((h) => h.x + h.width > cutoff);
    this.obstacles = this.obstacles.filter((o) => o.x + o.width > cutoff);
  }

  private getUpcomingNotices(): UpcomingNotice[] {
    const sleighNoseX = this.worldX + this.sleighX + 125;
    const screenRightX = this.worldX + this.width;
    const notices: UpcomingNotice[] = [];

    // Upcoming obstacles ahead of the reindeer nose, prioritizing advance visibility!
    const aheadObstacles = this.obstacles
      .filter((o) => !o.hit && o.x + o.width > sleighNoseX)
      .sort((a, b) => a.x - b.x)
      .slice(0, 2);

    for (const obs of aheadObstacles) {
      const distPx = Math.max(0, obs.x - sleighNoseX);
      const distToScreenRight = obs.x - screenRightX;
      // Show in meters (~10px = 1m) so player sees instructions BEFORE obstacle enters screen
      const distanceMeters = Math.max(0, Math.round(distPx / 5));
      const urgency: UpcomingNotice['urgency'] =
        distToScreenRight <= 0 ? 'now' : distToScreenRight < 320 ? 'soon' : 'far';

      // Best safe lane
      const allLanes: Lane[] = [0, 1, 2];
      const safeLanes = allLanes.filter((l) => !obs.blockedLanes.includes(l));
      const targetLane =
        safeLanes.includes(this.targetLane)
          ? this.targetLane
          : safeLanes[0] ?? 0;

      const needsLaneChange = obs.blockedLanes.includes(this.targetLane);

      notices.push({
        id: obs.id,
        type: 'obstacle',
        title: obs.label,
        instruction: needsLaneChange
          ? obs.recommendedAction
          : `ALL CLEAR — STAY ${this.laneName(this.targetLane)}!`,
        safeLaneHint: obs.safeLaneHint,
        emoji: obs.emoji,
        distanceMeters,
        urgency,
        needsLaneChange,
        targetLane,
        blockedLanes: obs.blockedLanes,
      });
    }

    // Next undelivered chimney notice
    const nextHouse = this.houses
      .filter((h) => !h.delivered && h.x + h.chimneyOffsetX + h.chimneyWidth > this.worldX + this.sleighX)
      .sort((a, b) => a.x - b.x)[0];

    if (nextHouse) {
      const chimX = nextHouse.x + nextHouse.chimneyOffsetX + nextHouse.chimneyWidth / 2;
      const distPx = Math.max(0, chimX - (this.worldX + this.sleighX + 35));
      const distanceMeters = Math.round(distPx / 5);
      notices.push({
        id: nextHouse.id + 100000,
        type: 'chimney',
        title: 'Target Chimney',
        instruction:
          distanceMeters <= 18
            ? 'SHOUT "DROP!" NOW!'
            : 'GET READY TO "DROP!"',
        safeLaneHint: 'ANY LANE',
        emoji: '🏠',
        distanceMeters,
        urgency: distanceMeters <= 18 ? 'now' : distanceMeters <= 60 ? 'soon' : 'far',
        needsLaneChange: false,
      });
    }

    return notices;
  }

  private emitHud(): void {
    this.onHudUpdate({
      phase: this.phase,
      stats: {
        delivered: this.delivered,
        goal: GOAL_PRESENTS,
        timeRemaining: this.timeRemaining,
        totalTime: TOTAL_TIME_SECONDS,
        giftsDropped: this.giftsDropped,
        obstaclesHit: this.obstaclesHit,
        commandsGiven: this.commandsGiven,
        voiceCommands: this.voiceCommands,
      },
      currentLane: this.targetLane,
      speedMode: this.speedMode,
      upcomingNotices: this.getUpcomingNotices(),
      lastReaction: this.lastReaction,
    });
  }

  private render(): void {
    renderGame(this.ctx, {
      width: this.width,
      height: this.height,
      time: this.time,
      worldX: this.worldX,
      sleighX: this.sleighX,
      sleighY: this.sleighY,
      sleighVy: this.sleighVy,
      targetLane: this.targetLane,
      speedMode: this.speedMode,
      speedPxPerSec: this.getCurrentSpeedPx(),
      stunTimer: this.stunTimer,
      laneYs: this.getLaneYs(),
      groundY: this.getGroundY(),
      houses: this.houses,
      obstacles: this.obstacles,
      gifts: this.gifts,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      snowflakes: this.snowflakes,
      santaBubble: this.santaBubble,
      reindeerBubble: this.reindeerBubble,
      upcomingNotices: this.phase === 'playing' ? this.getUpcomingNotices() : [],
      shoutFlash: this.shoutFlash,
    });
  }
}
