export interface Position {
  x: number;
  y: number;
}

export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export type GameMode = 'CLASSIC' | 'ENDLESS' | 'TIME_ATTACK' | 'SURVIVAL';

export type Difficulty = 'SLOW' | 'MEDIUM' | 'FAST';

export type SnakeStyle = 'SOLID' | 'DOTTED' | 'CHEVRON';

export type ActiveScreen =
  | 'STARTUP'
  | 'MENU'
  | 'GAME'
  | 'HIGH_SCORES'
  | 'SETTINGS'
  | 'LEVELS_INFO'
  | 'ABOUT'
  | 'DIFFICULTY_SELECT'
  | 'MODE_SELECT'
  | 'GAME_MODES_INFO'
  | 'ACHIEVEMENTS'
  | 'STATS'
  | 'SHUTDOWN';

export interface LevelConfig {
  id: number;
  name: string;
  obstacles: Position[];
  targetScore: number;
  baseSpeed: number; // in ms
}

export interface HighScore {
  score: number;
  level: number;
  mode: GameMode;
  difficulty: Difficulty;
  date: string;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  unlockedAt?: string;
  icon: string;
}

export interface GameStats {
  totalGamesPlayed: number;
  highestScore: number;
  averageScore: number;
  totalFoodsEaten: number;
  totalBonusFoodsEaten: number;
  totalBossFoodsEaten: number;
  highestLevelReached: number;
  totalScoreAccumulated: number;
}

export type PowerUpType = 'SPEED_BOOST' | 'SLOW_MOTION' | 'DOUBLE_SCORE' | 'SHIELD';

export interface ActivePowerUp {
  type: PowerUpType;
  timeLeftMs: number;
  durationMs: number;
}

export interface PowerUpItem {
  type: PowerUpType;
  position: Position;
  timeLeftMs: number;
}

export interface BossFoodItem {
  position: Position;
  timeLeftMs: number;
  maxTimeMs: number;
  points: number;
  tickCount: number;
}
