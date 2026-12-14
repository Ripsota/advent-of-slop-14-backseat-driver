export type Lane = 0 | 1 | 2; // 0 = HIGH, 1 = MID, 2 = LOW

export type SpeedMode = 'slow' | 'cruise' | 'dash';

export type CommandType = 'up' | 'down' | 'faster' | 'slower' | 'drop';

export type ObstacleKind =
  | 'tree'
  | 'cloud'
  | 'balloon'
  | 'spire'
  | 'owls'
  | 'garland';

export interface ObstacleSpec {
  kind: ObstacleKind;
  label: string;
  emoji: string;
  blockedLanes: Lane[];
  recommendedAction: string;
  safeLaneHint: string;
}

export interface Obstacle {
  id: number;
  x: number;
  width: number;
  kind: ObstacleKind;
  label: string;
  emoji: string;
  blockedLanes: Lane[];
  recommendedAction: string;
  safeLaneHint: string;
  hit: boolean;
  bobPhase: number;
}

export interface House {
  id: number;
  x: number;
  width: number;
  height: number;
  roofHeight: number;
  roofStyle: 'gable' | 'hip' | 'chalet' | 'victorian';
  wallColor: string;
  roofColor: string;
  trimColor: string;
  lightPalette: string[];
  chimneyOffsetX: number;
  chimneyWidth: number;
  chimneyHeight: number;
  delivered: boolean;
  celebrationTimer: number;
  smokePhase: number;
  windowsLit: boolean[];
}

export interface Gift {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  vr: number;
  boxColor: string;
  ribbonColor: string;
  active: boolean;
  age: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  shape: 'circle' | 'star' | 'confetti';
  rotation: number;
  vr: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface Snowflake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  speedX: number;
  alpha: number;
  layer: number;
}

export interface SpeechBubble {
  text: string;
  timer: number;
  maxTimer: number;
}

export interface UpcomingNotice {
  id: number;
  type: 'obstacle' | 'chimney';
  title: string;
  instruction: string;
  safeLaneHint: string;
  emoji: string;
  distanceMeters: number;
  urgency: 'far' | 'soon' | 'now';
  needsLaneChange: boolean;
  targetLane?: Lane;
  blockedLanes?: Lane[];
}

export type GamePhase = 'title' | 'playing' | 'won' | 'lost';

export interface GameStats {
  delivered: number;
  goal: number;
  timeRemaining: number;
  totalTime: number;
  giftsDropped: number;
  obstaclesHit: number;
  commandsGiven: number;
  voiceCommands: number;
}
