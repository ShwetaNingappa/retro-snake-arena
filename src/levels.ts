import { LevelConfig, Position } from './types';

// Grid size: 24 x 14
const WIDTH = 24;
const HEIGHT = 14;

function generateBoxObstacle(xStart: number, yStart: number, w: number, h: number): Position[] {
  const obstacles: Position[] = [];
  for (let x = xStart; x < xStart + w; x++) {
    for (let y = yStart; y < yStart + h; y++) {
      obstacles.push({ x, y });
    }
  }
  return obstacles;
}

export const LEVELS: LevelConfig[] = [
  {
    id: 1,
    name: 'Level 1: Plain',
    targetScore: 10,
    baseSpeed: 200, // slower, friendly
    obstacles: [], // Basic empty map
  },
  {
    id: 2,
    name: 'Level 2: Blocks',
    targetScore: 12,
    baseSpeed: 170,
    // 4 static corner block obstacles (size 2x1)
    obstacles: [
      { x: 3, y: 3 }, { x: 4, y: 3 },
      { x: 19, y: 3 }, { x: 20, y: 3 },
      { x: 3, y: 10 }, { x: 4, y: 10 },
      { x: 19, y: 10 }, { x: 20, y: 10 },
    ],
  },
  {
    id: 3,
    name: 'Level 3: Rails',
    targetScore: 15,
    baseSpeed: 140,
    // Two horizontal rails and small vertical blocks
    obstacles: [
      // Left rails
      { x: 5, y: 4 }, { x: 6, y: 4 }, { x: 7, y: 4 }, { x: 8, y: 4 },
      { x: 5, y: 9 }, { x: 6, y: 9 }, { x: 7, y: 9 }, { x: 8, y: 9 },
      // Right rails
      { x: 15, y: 4 }, { x: 16, y: 4 }, { x: 17, y: 4 }, { x: 18, y: 4 },
      { x: 15, y: 9 }, { x: 16, y: 9 }, { x: 17, y: 9 }, { x: 18, y: 9 },
    ],
  },
  {
    id: 4,
    name: 'Level 4: Speed Cage',
    targetScore: 18,
    baseSpeed: 110, // Faster speed!
    // A center square cage with openings on sides, plus some border notches
    obstacles: [
      // Top and bottom bars of center cage
      { x: 9, y: 3 }, { x: 10, y: 3 }, { x: 11, y: 3 }, { x: 12, y: 3 }, { x: 13, y: 3 }, { x: 14, y: 3 },
      { x: 9, y: 10 }, { x: 10, y: 10 }, { x: 11, y: 10 }, { x: 12, y: 10 }, { x: 13, y: 10 }, { x: 14, y: 10 },
      // Side blocks
      { x: 2, y: 6 }, { x: 2, y: 7 },
      { x: 21, y: 6 }, { x: 21, y: 7 },
    ],
  },
  {
    id: 5,
    name: 'Level 5: Maze',
    targetScore: 25,
    baseSpeed: 85, // Very fast!
    // Complex maze layout
    obstacles: [
      // Upper border maze spikes
      { x: 4, y: 1 }, { x: 4, y: 2 }, { x: 4, y: 3 }, { x: 4, y: 4 },
      { x: 19, y: 1 }, { x: 19, y: 2 }, { x: 19, y: 3 }, { x: 19, y: 4 },
      // Lower border maze spikes
      { x: 4, y: 9 }, { x: 4, y: 10 }, { x: 4, y: 11 }, { x: 4, y: 12 },
      { x: 19, y: 9 }, { x: 19, y: 10 }, { x: 19, y: 11 }, { x: 19, y: 12 },
      // Inner vertical obstacles
      { x: 11, y: 5 }, { x: 11, y: 6 }, { x: 11, y: 7 }, { x: 11, y: 8 },
      { x: 12, y: 5 }, { x: 12, y: 6 }, { x: 12, y: 7 }, { x: 12, y: 8 },
    ],
  },
];
