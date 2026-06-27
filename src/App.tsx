import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Trophy,
  Activity,
  Shield,
  Zap,
  Clock,
  Sparkles,
  Crown,
  Volume2,
  VolumeX,
  Play,
  Pause,
  RotateCcw,
  Settings,
  Info,
  HelpCircle,
  Check,
  Lock,
  Gamepad2,
  Heart,
  Skull,
  Award,
  ArrowLeft,
  AlertCircle,
  Sliders,
  Power
} from 'lucide-react';
import { LEVELS } from './levels';
import { sound } from './sound';
import {
  ActiveScreen,
  Difficulty,
  GameMode,
  HighScore,
  Position,
  Direction,
  SnakeStyle,
  Achievement,
  GameStats,
  PowerUpType,
  ActivePowerUp,
  PowerUpItem,
  BossFoodItem
} from './types';

// Grid Dimensions
const GRID_COLS = 24;
const GRID_ROWS = 14;
const CELL_SIZE = 16; // 16x16 pixels per cell
const CANVAS_WIDTH = GRID_COLS * CELL_SIZE; // 384
const CANVAS_HEIGHT = GRID_ROWS * CELL_SIZE; // 224

// Default structures
const DEFAULT_ACHIEVEMENTS: Achievement[] = [
  { id: 'first_food', title: 'First Bite', description: 'Eat your first food segment', unlocked: false, icon: 'Sparkles' },
  { id: 'score_100', title: 'Centurion', description: 'Achieve a score of 100 points', unlocked: false, icon: 'Trophy' },
  { id: 'score_500', title: 'Half Grand', description: 'Achieve a score of 500 points', unlocked: false, icon: 'Flame' },
  { id: 'score_1000', title: 'Snake Legend', description: 'Achieve a score of 1000 points', unlocked: false, icon: 'Crown' },
  { id: 'lvl_5', title: 'Maze Master', description: 'Reach Level 5 in Classic mode', unlocked: false, icon: 'Activity' },
  { id: 'bonus_10', title: 'Bonus Glutton', description: 'Eat 10 Special Bonus Foods', unlocked: false, icon: 'Zap' },
  { id: 'boss_slayer', title: 'Crown Hunter', description: 'Defeat and eat a Boss Food 🍎👑', unlocked: false, icon: 'Crown' },
  { id: 'shield_save', title: 'Cheat Death', description: 'Trigger a Shield protection save', unlocked: false, icon: 'Shield' },
  { id: 'power_master', title: 'Supercharged', description: 'Have 3 active power-ups simultaneously', unlocked: false, icon: 'Sparkles' },
  { id: 'all_modes', title: 'Jack of All Trades', description: 'Play all 4 game modes', unlocked: false, icon: 'HelpCircle' }
];

const DEFAULT_STATS: GameStats = {
  totalGamesPlayed: 0,
  highestScore: 0,
  averageScore: 0,
  totalFoodsEaten: 0,
  totalBonusFoodsEaten: 0,
  totalBossFoodsEaten: 0,
  highestLevelReached: 1,
  totalScoreAccumulated: 0
};

// Particle helper for visual effects
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number; // 1.0 to 0.0
  size: number;
}

// Floating Score popup helper
interface FloatingPopup {
  id: number;
  text: string;
  x: number;
  y: number;
  life: number; // 1.0 to 0.0
  color: string;
}

export default function App() {
  // Navigation & Screens
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>('STARTUP');
  const [menuIndex, setMenuIndex] = useState<number>(0);

  // Settings & Styles
  const [difficulty, setDifficulty] = useState<Difficulty>('MEDIUM');
  const [gameMode, setGameMode] = useState<GameMode>('CLASSIC');
  const [selectedMode, setSelectedMode] = useState<GameMode>('CLASSIC');
  const [snakeStyle, setSnakeStyle] = useState<SnakeStyle>('SOLID');
  const [isMuted, setIsMuted] = useState<boolean>(sound.isMuted());
  const [settingsIndex, setSettingsIndex] = useState<number>(0);

  // Premium Volume & Theme states
  const [soundVolume, setSoundVolume] = useState<number>(() => {
    const saved = localStorage.getItem('snake_xenzia_sound_volume');
    return saved ? Number(saved) : 80;
  });
  const [musicVolume, setMusicVolume] = useState<number>(() => {
    const saved = localStorage.getItem('snake_xenzia_music_volume');
    return saved ? Number(saved) : 50;
  });
  const [theme, setTheme] = useState<'CLASSIC_GREEN' | 'AMBER_WARM' | 'COSMIC_BLUE' | 'CYBER_PUNK'>(() => {
    const saved = localStorage.getItem('snake_xenzia_theme');
    return (saved as any) || 'CLASSIC_GREEN';
  });
  const [showFps, setShowFps] = useState<boolean>(() => {
    const saved = localStorage.getItem('snake_xenzia_show_fps');
    return saved === 'true';
  });
  const [fps, setFps] = useState<number>(60);
  const [screenShake, setScreenShake] = useState<number>(0);

  // Ghost Mode & Touch Enhancement States
  const [isGhostModeEnabled, setIsGhostModeEnabled] = useState<boolean>(true);
  const [ghostTimeLeftMs, setGhostTimeLeftMs] = useState<number>(0);
  const [vibrateOnFood, setVibrateOnFood] = useState<boolean>(true);
  const [vibrateOnBonus, setVibrateOnBonus] = useState<boolean>(true);
  const [vibrateOnGameOver, setVibrateOnGameOver] = useState<boolean>(true);
  const [swipeSensitivity, setSwipeSensitivity] = useState<number>(30);
  const [dpadPreference, setDpadPreference] = useState<'AUTO' | 'SHOW' | 'HIDE'>('AUTO');
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Game Engine State
  const [snake, setSnake] = useState<Position[]>([]);
  const [food, setFood] = useState<Position>({ x: 15, y: 7 });
  const [level, setLevel] = useState<number>(1);
  const [score, setScore] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [gameOverState, setGameOverState] = useState<{
    score: number;
    level: number;
    isNewHighScore: boolean;
  } | null>(null);

  // Stats, High Scores & Achievements
  const [highScores, setHighScores] = useState<HighScore[]>([]);
  const [stats, setStats] = useState<GameStats>(DEFAULT_STATS);
  const [achievements, setAchievements] = useState<Achievement[]>(DEFAULT_ACHIEVEMENTS);

  // New Features: Bonus Food, Boss Food, Power-Ups
  const [foodsEatenThisLevel, setFoodsEatenThisLevel] = useState<number>(0);
  const [foodsEatenInGame, setFoodsEatenInGame] = useState<number>(0);
  const [normalFoodsEatenCount, setNormalFoodsEatenCount] = useState<number>(0);
  
  const [isBonusActive, setIsBonusActive] = useState<boolean>(false);
  const [bonusTimeLeftSeconds, setBonusTimeLeftSeconds] = useState<number>(0);
  const [bonusPopupText, setBonusPopupText] = useState<string | null>(null);
  const [showBonusNotification, setShowBonusNotification] = useState<boolean>(false);
  const bonusNotificationTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const [bossFood, setBossFood] = useState<BossFoodItem | null>(null);
  const [activePowerUps, setActivePowerUps] = useState<ActivePowerUp[]>([]);
  const [powerUpItems, setPowerUpItems] = useState<PowerUpItem[]>([]);

  // Time Attack State
  const [timeAttackSeconds, setTimeAttackSeconds] = useState<number>(60);

  // Survival Mode State
  const [survivalTimeSeconds, setSurvivalTimeSeconds] = useState<number>(0);
  const [survivalObstacles, setSurvivalObstacles] = useState<Position[]>([]);

  // Invincibility State (Shield consumption triggers temporary invincibility)
  const [invincibilityTimeMs, setInvincibilityTimeMs] = useState<number>(0);

  // Dynamic Theme Custom Colors
  const getThemeColors = useCallback(() => {
    switch (theme) {
      case 'AMBER_WARM':
        return { bg: '#1c1200', fg: '#ffb000', glow: 'rgba(255, 176, 0, 0.3)', border: 'border-amber-500/50', text: 'text-amber-500' };
      case 'COSMIC_BLUE':
        return { bg: '#0b132b', fg: '#48cae4', glow: 'rgba(72, 202, 228, 0.3)', border: 'border-cyan-500/50', text: 'text-cyan-400' };
      case 'CYBER_PUNK':
        return { bg: '#180018', fg: '#ff007f', glow: 'rgba(255, 0, 127, 0.3)', border: 'border-pink-500/50', text: 'text-pink-500' };
      case 'CLASSIC_GREEN':
      default:
        return { bg: '#94b232', fg: '#2c3511', glow: 'rgba(44, 53, 17, 0.3)', border: 'border-[#2c3511]/50', text: 'text-[#2c3511]' };
    }
  }, [theme]);

  // Particle list & floating score list held in refs for 60fps requestAnimationFrame loop rendering
  const particlesRef = useRef<Particle[]>([]);
  const popupsRef = useRef<FloatingPopup[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const requestRef = useRef<number | null>(null);

  // Loop & movement control Refs
  const directionRef = useRef<Direction>('RIGHT');
  const lastProcessedDirectionRef = useRef<Direction>('RIGHT');
  const gameLoopTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isPlayingRef = useRef<boolean>(false);
  const bonusTimeLeftRef = useRef<number>(0);

  // Load High Scores, Stats, and Achievements from LocalStorage
  useEffect(() => {
    try {
      const storedScores = localStorage.getItem('snake_xenzia_high_scores_v2');
      if (storedScores) setHighScores(JSON.parse(storedScores));

      const storedStats = localStorage.getItem('snake_xenzia_stats_v2');
      if (storedStats) setStats(JSON.parse(storedStats));

      const storedAch = localStorage.getItem('snake_xenzia_achievements_v2');
      if (storedAch) {
        const parsed = JSON.parse(storedAch) as Achievement[];
        // Merge with defaults to ensure any new achievements are loaded
        const merged = DEFAULT_ACHIEVEMENTS.map((def) => {
          const found = parsed.find((p) => p.id === def.id);
          return found ? { ...def, unlocked: found.unlocked, unlockedAt: found.unlockedAt } : def;
        });
        setAchievements(merged);
      }

      const savedMuted = localStorage.getItem('snake_xenzia_muted');
      if (savedMuted === 'true') {
        setIsMuted(true);
        sound.setMuted(true);
      }

      const savedStyle = localStorage.getItem('snake_xenzia_snake_style');
      if (savedStyle === 'SOLID' || savedStyle === 'DOTTED' || savedStyle === 'CHEVRON') {
        setSnakeStyle(savedStyle as SnakeStyle);
      }

      const savedGhostMode = localStorage.getItem('snake_xenzia_ghost_mode');
      if (savedGhostMode !== null) setIsGhostModeEnabled(savedGhostMode === 'true');

      const savedVibrateFood = localStorage.getItem('snake_xenzia_vibrate_food');
      if (savedVibrateFood !== null) setVibrateOnFood(savedVibrateFood === 'true');

      const savedVibrateBonus = localStorage.getItem('snake_xenzia_vibrate_bonus');
      if (savedVibrateBonus !== null) setVibrateOnBonus(savedVibrateBonus === 'true');

      const savedVibrateGameOver = localStorage.getItem('snake_xenzia_vibrate_gameover');
      if (savedVibrateGameOver !== null) setVibrateOnGameOver(savedVibrateGameOver === 'true');

      const savedSwipeSensitivity = localStorage.getItem('snake_xenzia_swipe_sensitivity');
      if (savedSwipeSensitivity !== null) setSwipeSensitivity(Number(savedSwipeSensitivity));

      const savedDpadPref = localStorage.getItem('snake_xenzia_dpad_pref');
      if (savedDpadPref !== null) setDpadPreference(savedDpadPref as 'AUTO' | 'SHOW' | 'HIDE');

      // Detect touch device support
      if (typeof window !== 'undefined') {
        const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
        setIsTouchDevice(hasTouch);
      }
    } catch (e) {
      console.warn('LocalStorage load error:', e);
    }

    // Classic Nokia Startup Sequence Chime
    sound.playStartup();
    const startTimer = setTimeout(() => {
      setActiveScreen('MENU');
    }, 2800);

    return () => {
      clearTimeout(startTimer);
      if (gameLoopTimeoutRef.current) clearTimeout(gameLoopTimeoutRef.current);
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  // Sync mute toggle with sound manager
  const handleMuteToggle = useCallback(() => {
    sound.playKey();
    const muted = sound.toggleMute();
    setIsMuted(muted);
  }, []);

  // Speed factor based on difficulty
  const getGameSpeed = useCallback(() => {
    let base = 100; // Medium
    if (difficulty === 'SLOW') base = 150;
    if (difficulty === 'FAST') base = 70;

    // Adjust for active powerups
    const hasSpeedBoost = activePowerUps.some((p) => p.type === 'SPEED_BOOST');
    const hasSlowMo = activePowerUps.some((p) => p.type === 'SLOW_MOTION');

    if (hasSpeedBoost) base = Math.round(base * 0.65); // Faster
    if (hasSlowMo) base = Math.round(base * 1.5); // Slower

    // Endless mode scales speed higher and higher
    if (gameMode === 'ENDLESS') {
      const endlessFactor = Math.floor(foodsEatenInGame / 8);
      base = Math.max(45, base - endlessFactor * 4);
    }

    // Survival mode gets continuously faster
    if (gameMode === 'SURVIVAL') {
      const survivalFactor = Math.floor(survivalTimeSeconds / 10);
      base = Math.max(40, base - survivalFactor * 5);
    }

    return base;
  }, [difficulty, activePowerUps, gameMode, foodsEatenInGame, survivalTimeSeconds]);

  // Score multiplier calculation
  const getScoreMultiplier = useCallback(() => {
    let mult = 1.5; // Medium
    if (difficulty === 'SLOW') mult = 1.0;
    if (difficulty === 'FAST') mult = 2.0;

    // Powerup modifiers
    const hasDoubleScore = activePowerUps.some((p) => p.type === 'DOUBLE_SCORE');
    const hasSpeedBoost = activePowerUps.some((p) => p.type === 'SPEED_BOOST');

    if (hasDoubleScore) mult *= 2.0;
    if (hasSpeedBoost) mult *= 1.5; // Incentive for speed!

    return mult;
  }, [difficulty, activePowerUps]);

  // Create customized float score popping visual
  const triggerPopup = (text: string, x: number, y: number, color: string = '#2c3511') => {
    popupsRef.current.push({
      id: Date.now() + Math.random(),
      text,
      x: x * CELL_SIZE + CELL_SIZE / 2,
      y: y * CELL_SIZE,
      life: 1.0,
      color
    });
  };

  // Spawn retro explosion particles at position
  const spawnExplosion = (x: number, y: number, count = 8, customColor?: string) => {
    const defaultColors = ['#2c3511', '#516120', '#1c220a'];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.5 + Math.random() * 2;
      particlesRef.current.push({
        x: x * CELL_SIZE + CELL_SIZE / 2,
        y: y * CELL_SIZE + CELL_SIZE / 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: customColor || defaultColors[Math.floor(Math.random() * defaultColors.length)],
        life: 1.0,
        size: 1.5 + Math.random() * 2
      });
    }
  };

  // Generate a random position free of snake, obstacles, food, powerups, boss
  const generateNewFoodPosition = useCallback((
    currentSnake: Position[],
    currentObstacles: Position[]
  ): Position => {
    let attempts = 0;
    while (attempts < 300) {
      const x = Math.floor(Math.random() * GRID_COLS);
      const y = Math.floor(Math.random() * GRID_ROWS);

      const hitsSnake = currentSnake.some((s) => s.x === x && s.y === y);
      const hitsObstacle = currentObstacles.some((obs) => obs.x === x && obs.y === y);
      const hitsPowerUp = powerUpItems.some((p) => p.position.x === x && p.position.y === y);
      const hitsBoss = bossFood && bossFood.position.x === x && bossFood.position.y === y;

      if (!hitsSnake && !hitsObstacle && !hitsPowerUp && !hitsBoss) {
        return { x, y };
      }
      attempts++;
    }
    return { x: 5, y: 5 }; // Fallback
  }, [powerUpItems, bossFood]);

  // Handle Achievement Checking
  const checkAchievements = useCallback((updatedScore: number, updatedStats: GameStats, latestLevel: number) => {
    setAchievements((prev) => {
      let changed = false;
      const next = prev.map((ach) => {
        if (ach.unlocked) return ach;

        let shouldUnlock = false;
        if (ach.id === 'first_food' && updatedStats.totalFoodsEaten >= 1) shouldUnlock = true;
        if (ach.id === 'score_100' && updatedScore >= 100) shouldUnlock = true;
        if (ach.id === 'score_500' && updatedScore >= 500) shouldUnlock = true;
        if (ach.id === 'score_1000' && updatedScore >= 1000) shouldUnlock = true;
        if (ach.id === 'lvl_5' && gameMode === 'CLASSIC' && latestLevel >= 5) shouldUnlock = true;
        if (ach.id === 'bonus_10' && updatedStats.totalBonusFoodsEaten >= 10) shouldUnlock = true;
        if (ach.id === 'boss_slayer' && updatedStats.totalBossFoodsEaten >= 1) shouldUnlock = true;
        
        if (shouldUnlock) {
          changed = true;
          sound.playBonusCollect(); // Play satisfying jingle
          triggerPopup('ACHIEVEMENT UNLOCKED! 🏆', GRID_COLS / 2, GRID_ROWS / 2 - 2, '#2c3511');
          return {
            ...ach,
            unlocked: true,
            unlockedAt: new Date().toLocaleDateString()
          };
        }
        return ach;
      });

      if (changed) {
        localStorage.setItem('snake_xenzia_achievements_v2', JSON.stringify(next));
      }
      return next;
    });
  }, [gameMode]);

  // Update Global Statistics
  const updateStatsAndSave = useCallback((finalScore: number, finalLevel: number, foodCount: number, bonusCount: number, bossCount: number) => {
    try {
      const stored = localStorage.getItem('snake_xenzia_stats_v2');
      const currentStats: GameStats = stored ? JSON.parse(stored) : { ...DEFAULT_STATS };

      const gamesPlayed = currentStats.totalGamesPlayed + 1;
      const accumulated = currentStats.totalScoreAccumulated + finalScore;
      const highest = Math.max(currentStats.highestScore, finalScore);
      const maxLvl = gameMode === 'CLASSIC' ? Math.max(currentStats.highestLevelReached, finalLevel) : currentStats.highestLevelReached;

      const updated: GameStats = {
        totalGamesPlayed: gamesPlayed,
        highestScore: highest,
        averageScore: Math.round(accumulated / gamesPlayed),
        totalFoodsEaten: currentStats.totalFoodsEaten + foodCount,
        totalBonusFoodsEaten: currentStats.totalBonusFoodsEaten + bonusCount,
        totalBossFoodsEaten: currentStats.totalBossFoodsEaten + bossCount,
        highestLevelReached: maxLvl,
        totalScoreAccumulated: accumulated
      };

      setStats(updated);
      localStorage.setItem('snake_xenzia_stats_v2', JSON.stringify(updated));

      // Trigger achievement check
      checkAchievements(finalScore, updated, finalLevel);
    } catch (e) {
      console.error('Stats saving failed:', e);
    }
  }, [gameMode, checkAchievements]);

  // Save High Score
  const saveHighScore = useCallback((finalScore: number, finalLevel: number) => {
    try {
      const newScore: HighScore = {
        score: finalScore,
        level: finalLevel,
        mode: gameMode,
        difficulty,
        date: new Date().toLocaleDateString()
      };

      const updated = [...highScores, newScore]
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);

      setHighScores(updated);
      localStorage.setItem('snake_xenzia_high_scores_v2', JSON.stringify(updated));

      return updated[0].score === finalScore && finalScore > 0;
    } catch (e) {
      console.error('High scores saving failed:', e);
      return false;
    }
  }, [highScores, gameMode, difficulty]);

  // Trigger Game Over
  const triggerGameOver = useCallback((finalScore: number, finalLevel: number, causeOfCrash: string) => {
    isPlayingRef.current = false;
    if (gameLoopTimeoutRef.current) clearTimeout(gameLoopTimeoutRef.current);
    sound.playGameOver();
    if (vibrateOnGameOver) triggerVibrate([250, 100, 250]);

    // Spawn massive explosion particles centered on snake head
    if (snake.length > 0) {
      spawnExplosion(snake[0].x, snake[0].y, 25, '#2c3511');
    }

    const isNewHigh = saveHighScore(finalScore, finalLevel);
    setGameOverState({
      score: finalScore,
      level: finalLevel,
      isNewHighScore: isNewHigh
    });

    // Compute metrics and update persistence
    let normalFoodEaten = foodsEatenThisLevel;
    if (gameMode !== 'CLASSIC') {
      normalFoodEaten = foodsEatenInGame;
    }
    
    // Save stats
    updateStatsAndSave(finalScore, finalLevel, normalFoodEaten, 0, 0);

    setActiveScreen('HIGH_SCORES');
  }, [snake, saveHighScore, gameMode, foodsEatenThisLevel, foodsEatenInGame, updateStatsAndSave, vibrateOnGameOver]);

  // Timer loop for Time Attack mode
  useEffect(() => {
    if (!isPlayingRef.current || isPaused || activeScreen !== 'GAME' || gameMode !== 'TIME_ATTACK') return;
    const interval = setInterval(() => {
      setTimeAttackSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          triggerGameOver(score, level, 'TIME RUN OUT');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isPaused, activeScreen, gameMode, triggerGameOver, score, level]);

  // Timer loop for Survival Mode metrics & obstacle addition
  useEffect(() => {
    if (!isPlayingRef.current || isPaused || activeScreen !== 'GAME' || gameMode !== 'SURVIVAL') return;
    const interval = setInterval(() => {
      setSurvivalTimeSeconds((prev) => {
        const nextTime = prev + 1;
        // Every 15 seconds, spawn an obstacle
        if (nextTime % 15 === 0) {
          setSurvivalObstacles((currentObs) => {
            let placed = false;
            let attempts = 0;
            const updated = [...currentObs];
            while (!placed && attempts < 100) {
              const rx = Math.floor(Math.random() * GRID_COLS);
              const ry = Math.floor(Math.random() * GRID_ROWS);
              const overlapsSnake = snake.some((s) => s.x === rx && s.y === ry);
              const overlapsFood = food.x === rx && food.y === ry;
              const overlapsExisting = updated.some((o) => o.x === rx && o.y === ry);

              if (!overlapsSnake && !overlapsFood && !overlapsExisting) {
                updated.push({ x: rx, y: ry });
                placed = true;
                sound.playBonusSpawn();
                triggerPopup('BARRIER! 🛑', rx, ry, '#2c3511');
              }
              attempts++;
            }
            return updated;
          });
        }
        return nextTime;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isPaused, activeScreen, gameMode, snake, food]);

  // Handle active powerups duration ticking
  useEffect(() => {
    if (!isPlayingRef.current || isPaused || activeScreen !== 'GAME') return;
    const interval = setInterval(() => {
      setActivePowerUps((prev) => {
        const updated = prev
          .map((p) => ({ ...p, timeLeftMs: p.timeLeftMs - 250 }))
          .filter((p) => p.timeLeftMs > 0);

        // Check achievement for overcharging
        if (updated.length >= 3) {
          checkAchievements(score, stats, level);
        }

        return updated;
      });

      // Tick invincibility down
      setInvincibilityTimeMs((prev) => Math.max(0, prev - 250));

      // Tick ghost mode duration down
      setGhostTimeLeftMs((prev) => Math.max(0, prev - 250));

      // Tick powerups on board
      setPowerUpItems((prev) => {
        return prev
          .map((item) => ({ ...item, timeLeftMs: item.timeLeftMs - 250 }))
          .filter((item) => item.timeLeftMs > 0);
      });

      // Tick Boss Food
      setBossFood((prev) => {
        if (!prev) return null;
        const nextTime = prev.timeLeftMs - 250;
        if (nextTime <= 0) {
          sound.playGameOver(); // sad beep
          triggerPopup('BOSS ESCAPED! 💨', prev.position.x, prev.position.y);
          return null;
        }
        return { ...prev, timeLeftMs: nextTime };
      });
    }, 250);

    return () => clearInterval(interval);
  }, [isPaused, activeScreen, checkAchievements, score, stats, level]);

  // Initialize and Boot Game Play
  const handleStartGame = useCallback((chosenMode?: GameMode, chosenDiff?: Difficulty) => {
    sound.playKey();
    
    // Reset states
    setLevel(1);
    setScore(0);
    setIsPaused(false);
    setGameOverState(null);
    setFoodsEatenThisLevel(0);
    setFoodsEatenInGame(0);
    setNormalFoodsEatenCount(0);
    setIsBonusActive(false);
    setBonusPopupText(null);
    setShowBonusNotification(false);
    if (bonusNotificationTimeoutRef.current) {
      clearTimeout(bonusNotificationTimeoutRef.current);
    }
    setBossFood(null);
    setActivePowerUps([]);
    setPowerUpItems([]);
    setTimeAttackSeconds(60);
    setSurvivalTimeSeconds(0);
    setSurvivalObstacles([]);
    setInvincibilityTimeMs(0);
    setGhostTimeLeftMs(0);

    // Save refs & canvas animation variables
    particlesRef.current = [];
    popupsRef.current = [];

    const finalMode = chosenMode || gameMode;
    const finalDiff = chosenDiff || difficulty;
    setGameMode(finalMode);
    setDifficulty(finalDiff);

    // Initial centered horizontal snake body
    const initialSnake: Position[] = [
      { x: 10, y: 7 },
      { x: 9, y: 7 },
      { x: 8, y: 7 },
      { x: 7, y: 7 }
    ];
    setSnake(initialSnake);
    directionRef.current = 'RIGHT';
    lastProcessedDirectionRef.current = 'RIGHT';

    // Get obstacles
    const initialObstacles = finalMode === 'CLASSIC' ? LEVELS[0].obstacles : [];
    const firstFood = generateNewFoodPosition(initialSnake, initialObstacles);
    setFood(firstFood);

    isPlayingRef.current = true;
    setActiveScreen('GAME');
  }, [gameMode, difficulty, generateNewFoodPosition]);

  // Progress level in Classic mode
  const progressToNextLevel = useCallback((currentSnake: Position[], currentLevel: number) => {
    sound.playLevelUp();
    setFoodsEatenThisLevel(0);
    setIsBonusActive(false);
    const nextLevel = currentLevel + 1;

    // Check stats for max level reached
    const stored = localStorage.getItem('snake_xenzia_stats_v2');
    if (stored) {
      const cur = JSON.parse(stored) as GameStats;
      cur.highestLevelReached = Math.max(cur.highestLevelReached, nextLevel);
      localStorage.setItem('snake_xenzia_stats_v2', JSON.stringify(cur));
      setStats(cur);
    }

    if (nextLevel > LEVELS.length) {
      // Endless cycling after completing all levels
      setLevel(1);
      const foodPos = generateNewFoodPosition(currentSnake, LEVELS[0].obstacles);
      setFood(foodPos);
      triggerPopup('ALL LEVELS BEATEN! RETRO LOOP 💥', GRID_COLS / 2, GRID_ROWS / 2, '#2c3511');
    } else {
      setLevel(nextLevel);
      const nextConfig = LEVELS[nextLevel - 1];
      const foodPos = generateNewFoodPosition(currentSnake, nextConfig.obstacles);
      setFood(foodPos);
      triggerPopup(`STAGE ${nextLevel} PREPARE! 🚀`, GRID_COLS / 2, GRID_ROWS / 2);
    }
  }, [generateNewFoodPosition]);

  // Spawns power-up item randomly
  const spawnRandomPowerUp = (currentSnake: Position[]) => {
    const powerUps: PowerUpType[] = ['SPEED_BOOST', 'SLOW_MOTION', 'DOUBLE_SCORE', 'SHIELD'];
    const chosenType = powerUps[Math.floor(Math.random() * powerUps.length)];
    const activeObs = gameMode === 'CLASSIC' ? (LEVELS[level - 1]?.obstacles || []) : gameMode === 'SURVIVAL' ? survivalObstacles : [];
    const pos = generateNewFoodPosition(currentSnake, activeObs);

    const newItem: PowerUpItem = {
      type: chosenType,
      position: pos,
      timeLeftMs: 10000 // Lasts 10s on board
    };

    setPowerUpItems((prev) => [...prev, newItem]);
    sound.playBonusSpawn();
    if (vibrateOnBonus) triggerVibrate([60, 40, 60]);
    triggerPopup(`${chosenType.replace('_', ' ')} SPAWNED! 🌟`, pos.x, pos.y);
  };

  // Main game tick logic running at game speed intervals
  const gameTick = useCallback(() => {
    if (!isPlayingRef.current || isPaused || activeScreen !== 'GAME') return;

    // 1. Move Boss Food if active
    setBossFood((prevBoss) => {
      if (!prevBoss) return null;
      // Increment moves counter
      const nextTickCount = prevBoss.tickCount + 1;
      if (nextTickCount % 3 === 0) {
        // Move boss slowly
        const dirs: Direction[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
        const randomDir = dirs[Math.floor(Math.random() * dirs.length)];
        const nextPos = { ...prevBoss.position };

        if (randomDir === 'UP') nextPos.y -= 1;
        if (randomDir === 'DOWN') nextPos.y += 1;
        if (randomDir === 'LEFT') nextPos.x -= 1;
        if (randomDir === 'RIGHT') nextPos.x += 1;

        // Wrap or bounds check
        nextPos.x = (nextPos.x + GRID_COLS) % GRID_COLS;
        nextPos.y = (nextPos.y + GRID_ROWS) % GRID_ROWS;

        // Validate cell
        const obs = gameMode === 'CLASSIC' ? (LEVELS[level - 1]?.obstacles || []) : gameMode === 'SURVIVAL' ? survivalObstacles : [];
        const hitsSnake = snake.some((s) => s.x === nextPos.x && s.y === nextPos.y);
        const hitsObs = obs.some((o) => o.x === nextPos.x && o.y === nextPos.y);

        if (!hitsSnake && !hitsObs) {
          return { ...prevBoss, position: nextPos, tickCount: nextTickCount };
        }
      }
      return { ...prevBoss, tickCount: nextTickCount };
    });

    // 2. Spawn bonus foods timers ticking
    if (isBonusActive) {
      const delay = getGameSpeed();
      const nextTime = Math.max(0, bonusTimeLeftRef.current - delay);
      bonusTimeLeftRef.current = nextTime;

      if (nextTime <= 0) {
        setIsBonusActive(false);
        setNormalFoodsEatenCount(0);
        setBonusTimeLeftSeconds(0);

        setShowBonusNotification(false);
        if (bonusNotificationTimeoutRef.current) {
          clearTimeout(bonusNotificationTimeoutRef.current);
        }

        // Replace food with normal
        setSnake((currentSnake) => {
          const obs = gameMode === 'CLASSIC' ? (LEVELS[level - 1]?.obstacles || []) : gameMode === 'SURVIVAL' ? survivalObstacles : [];
          const nextFood = generateNewFoodPosition(currentSnake, obs);
          setFood(nextFood);
          return currentSnake;
        });
        return;
      } else {
        setBonusTimeLeftSeconds(Math.ceil(nextTime / 1000));
      }
    }

    // 3. Perform Snake Body Updates
    setSnake((prevSnake) => {
      if (prevSnake.length === 0) return prevSnake;

      const currentDir = directionRef.current;
      lastProcessedDirectionRef.current = currentDir;

      const head = prevSnake[0];
      let nextHead: Position = { ...head };

      switch (currentDir) {
        case 'UP': nextHead.y -= 1; break;
        case 'DOWN': nextHead.y += 1; break;
        case 'LEFT': nextHead.x -= 1; break;
        case 'RIGHT': nextHead.x += 1; break;
      }

      // Check bounds & wall crash depending on mode
      const hasWrap = gameMode === 'ENDLESS' || gameMode === 'TIME_ATTACK';
      if (hasWrap) {
        nextHead.x = (nextHead.x + GRID_COLS) % GRID_COLS;
        nextHead.y = (nextHead.y + GRID_ROWS) % GRID_ROWS;
      } else {
        // Solid wall crash detection
        if (nextHead.x < 0 || nextHead.x >= GRID_COLS || nextHead.y < 0 || nextHead.y >= GRID_ROWS) {
          if (invincibilityTimeMs > 0) {
            // Invincible ghost mode, wrap safely
            nextHead.x = (nextHead.x + GRID_COLS) % GRID_COLS;
            nextHead.y = (nextHead.y + GRID_ROWS) % GRID_ROWS;
          } else {
            // Check shield active
            const hasShield = activePowerUps.some((p) => p.type === 'SHIELD');
            if (hasShield) {
              setTimeout(() => {
                setActivePowerUps((prev) => prev.filter((p) => p.type !== 'SHIELD'));
                setInvincibilityTimeMs(1500); // 1.5s invincibility
                sound.playGameOver(); // play alert
                triggerPopup('SHIELD CONSUMED! 🛡️', head.x, head.y);
                spawnExplosion(head.x, head.y, 10, '#10b981');
                
                // Track achievement
                setAchievements((achPrev) => {
                  return achPrev.map((ach) => {
                    if (ach.id === 'shield_save' && !ach.unlocked) {
                      return { ...ach, unlocked: true, unlockedAt: new Date().toLocaleDateString() };
                    }
                    return ach;
                  });
                });
              }, 0);
              return prevSnake;
            } else {
              setTimeout(() => triggerGameOver(score, level, 'WALL COLLISION'), 0);
              return prevSnake;
            }
          }
        }
      }

      // Self-collision checks
      const hitSelf = prevSnake.some((segment) => segment.x === nextHead.x && segment.y === nextHead.y);
      if (hitSelf && invincibilityTimeMs === 0) {
        // Ghost Mode active check
        const isGhostActive = (gameMode === 'ENDLESS' || gameMode === 'SURVIVAL') && isGhostModeEnabled && ghostTimeLeftMs > 0;
        if (isGhostActive) {
          // Pass through nicely with a tiny sparkle particle
          setTimeout(() => {
            spawnExplosion(nextHead.x, nextHead.y, 2, '#c084fc');
          }, 0);
        } else {
          // Shield save check
          const hasShield = activePowerUps.some((p) => p.type === 'SHIELD');
          if (hasShield) {
            setTimeout(() => {
              setActivePowerUps((prev) => prev.filter((p) => p.type !== 'SHIELD'));
              setInvincibilityTimeMs(1500);
              sound.playGameOver();
              triggerPopup('SHIELD SAVED YOU! 🛡️', nextHead.x, nextHead.y);
              spawnExplosion(nextHead.x, nextHead.y, 10, '#10b981');
            }, 0);
          } else {
            setTimeout(() => triggerGameOver(score, level, 'SELF CRASH'), 0);
            return prevSnake;
          }
        }
      }

      // Obstacle collision checks
      const currentObstacles = gameMode === 'CLASSIC' ? (LEVELS[level - 1]?.obstacles || []) : gameMode === 'SURVIVAL' ? survivalObstacles : [];
      const hitObstacle = currentObstacles.some((obs) => obs.x === nextHead.x && obs.y === nextHead.y);
      if (hitObstacle && invincibilityTimeMs === 0) {
        const hasShield = activePowerUps.some((p) => p.type === 'SHIELD');
        if (hasShield) {
          setTimeout(() => {
            setActivePowerUps((prev) => prev.filter((p) => p.type !== 'SHIELD'));
            setInvincibilityTimeMs(1500);
            sound.playGameOver();
            triggerPopup('SHIELD SAVE! 🛡️', nextHead.x, nextHead.y);
            spawnExplosion(nextHead.x, nextHead.y, 10, '#10b981');
          }, 0);
        } else {
          setTimeout(() => triggerGameOver(score, level, 'OBSTACLE CRASH'), 0);
          return prevSnake;
        }
      }

      const newSnake = [nextHead, ...prevSnake];

      // 4. Check Eaten Boss Food!
      if (bossFood && nextHead.x === bossFood.position.x && nextHead.y === bossFood.position.y) {
        setTimeout(() => {
          sound.playBonusCollect();
          if (vibrateOnBonus) triggerVibrate([100, 50, 100]);
          const baseBossPoints = difficulty === 'SLOW' ? 500 : difficulty === 'FAST' ? 1000 : 750;
          const mult = getScoreMultiplier();
          const pts = Math.round(baseBossPoints * mult);

          setScore((s) => s + pts);
          triggerPopup(`+${pts} BOSS! 👑`, nextHead.x, nextHead.y, '#f59e0b');
          spawnExplosion(nextHead.x, nextHead.y, 18, '#d97706');
          setBossFood(null);

          // Update metrics
          localStorage.setItem('snake_xenzia_stats_v2', JSON.stringify({
            ...stats,
            totalBossFoodsEaten: stats.totalBossFoodsEaten + 1
          }));
          setStats((prevS) => ({ ...prevS, totalBossFoodsEaten: prevS.totalBossFoodsEaten + 1 }));
        }, 0);
      }

      // 5. Check Eaten Power-Up Items
      const eatenPowerIdx = powerUpItems.findIndex((p) => p.position.x === nextHead.x && p.position.y === nextHead.y);
      if (eatenPowerIdx !== -1) {
        const eatenPower = powerUpItems[eatenPowerIdx];
        setTimeout(() => {
          sound.playBonusCollect();
          spawnExplosion(eatenPower.position.x, eatenPower.position.y, 12, '#3b82f6');
          triggerPopup(`${eatenPower.type} ACTIVE! ⚡`, eatenPower.position.x, eatenPower.position.y, '#3b82f6');

          // Activate powerup
          setActivePowerUps((prevPowers) => {
            const filtered = prevPowers.filter((p) => p.type !== eatenPower.type);
            return [...filtered, { type: eatenPower.type, timeLeftMs: 10000, durationMs: 10000 }];
          });

          // Trigger Ghost Mode if enabled and in Endless or Survival modes
          if (isGhostModeEnabled && (gameMode === 'ENDLESS' || gameMode === 'SURVIVAL')) {
            setGhostTimeLeftMs(5000);
            if (vibrateOnBonus) triggerVibrate([80, 50, 80]);
            triggerPopup('GHOST MODE! 👻', eatenPower.position.x, eatenPower.position.y, '#c084fc');
            spawnExplosion(eatenPower.position.x, eatenPower.position.y, 15, '#c084fc');
          } else {
            if (vibrateOnBonus) triggerVibrate(100);
          }

          // Remove item from board
          setPowerUpItems((prevItems) => prevItems.filter((_, idx) => idx !== eatenPowerIdx));
        }, 0);
      }

      // 6. Check Eaten Normal or Special Bonus Foods
      if (nextHead.x === food.x && nextHead.y === food.y) {
        if (isBonusActive) {
          // Eating Special Bonus Food
          let bonusPoints = 30;
          const elapsed = 8000 - bonusTimeLeftRef.current;
          if (elapsed <= 2500) bonusPoints = 120;
          else if (elapsed <= 5000) bonusPoints = 80;
          else if (elapsed <= 7000) bonusPoints = 50;

          setTimeout(() => {
            sound.playBonusCollect();
            if (vibrateOnBonus) triggerVibrate([80, 50, 80]);
            const mult = getScoreMultiplier();
            const pts = Math.round(bonusPoints * mult);

            setScore((s) => s + pts);
            triggerPopup(`+${pts} BONUS! 🌟`, nextHead.x, nextHead.y, '#10b981');
            spawnExplosion(nextHead.x, nextHead.y, 12, '#10b981');

            setIsBonusActive(false);
            setNormalFoodsEatenCount(0);
            setBonusTimeLeftSeconds(0);
            setShowBonusNotification(false);
            if (bonusNotificationTimeoutRef.current) {
              clearTimeout(bonusNotificationTimeoutRef.current);
            }

            const nextTotalEaten = foodsEatenInGame + 1;
            setFoodsEatenInGame(nextTotalEaten);

            // Time attack extension
            if (gameMode === 'TIME_ATTACK') {
              setTimeAttackSeconds((t) => Math.min(99, t + 7));
            }

            // Spawn normal food next
            const activeObs = gameMode === 'CLASSIC' ? (LEVELS[level - 1]?.obstacles || []) : gameMode === 'SURVIVAL' ? survivalObstacles : [];
            const nextFood = generateNewFoodPosition(newSnake, activeObs);
            setFood(nextFood);

            // Update stats
            setStats((prevS) => ({ ...prevS, totalBonusFoodsEaten: prevS.totalBonusFoodsEaten + 1 }));
          }, 0);
        } else {
          // Eating Normal Food!
          setTimeout(() => {
            sound.playFood();
            if (vibrateOnFood) triggerVibrate(50);
            const mult = getScoreMultiplier();
            const pts = Math.round(10 * mult);

            setScore((s) => s + pts);
            triggerPopup(`+${pts}`, nextHead.x, nextHead.y, '#2c3511');
            spawnExplosion(nextHead.x, nextHead.y, 6);

            const nextNormalCount = normalFoodsEatenCount + 1;
            const nextTotalEaten = foodsEatenInGame + 1;
            const nextLevelEaten = foodsEatenThisLevel + 1;

            setFoodsEatenInGame(nextTotalEaten);
            setFoodsEatenThisLevel(nextLevelEaten);

            // Time attack bonus time
            if (gameMode === 'TIME_ATTACK') {
              setTimeAttackSeconds((t) => Math.min(99, t + 3));
            }

            // A. Spawn Boss Food on every 25th food eaten!
            if (nextTotalEaten > 0 && nextTotalEaten % 25 === 0) {
              sound.playBonusSpawn();
              if (vibrateOnBonus) triggerVibrate([60, 40, 60]);
              const obs = gameMode === 'CLASSIC' ? (LEVELS[level - 1]?.obstacles || []) : gameMode === 'SURVIVAL' ? survivalObstacles : [];
              const bossPos = generateNewFoodPosition(newSnake, obs);
              setBossFood({
                position: bossPos,
                timeLeftMs: 10000,
                maxTimeMs: 10000,
                points: difficulty === 'SLOW' ? 500 : difficulty === 'FAST' ? 1000 : 750,
                tickCount: 0
              });
              triggerPopup('BOSS FOOD APPEARED! 🍎👑', bossPos.x, bossPos.y, '#f59e0b');
            }

            // B. Random Power-Up item Spawner (15% chance, or guaranteed at 7 food intervals)
            if (Math.random() < 0.15 || nextNormalCount === 7) {
              spawnRandomPowerUp(newSnake);
            }

            // C. Classic Level progress vs spawning Special Bonus food
            const levelConfig = LEVELS[level - 1] || LEVELS[0];
            if (gameMode === 'CLASSIC' && nextLevelEaten >= levelConfig.targetScore) {
              setNormalFoodsEatenCount(0);
              progressToNextLevel(newSnake, level);
            } else {
              if (nextNormalCount >= 5) {
                // Spawn Special Bonus Food (timed target)
                setIsBonusActive(true);
                setBonusTimeLeftSeconds(8);
                bonusTimeLeftRef.current = 8000;
                setBonusPopupText('⭐ BONUS STAR APPEARED!');
                setShowBonusNotification(true);
                if (bonusNotificationTimeoutRef.current) {
                  clearTimeout(bonusNotificationTimeoutRef.current);
                }
                bonusNotificationTimeoutRef.current = setTimeout(() => {
                  setShowBonusNotification(false);
                }, 1500);
                sound.playBonusSpawn();
                if (vibrateOnBonus) triggerVibrate([60, 40, 60]);

                const obs = gameMode === 'CLASSIC' ? (LEVELS[level - 1]?.obstacles || []) : gameMode === 'SURVIVAL' ? survivalObstacles : [];
                const nextFood = generateNewFoodPosition(newSnake, obs);
                setFood(nextFood);
              } else {
                setNormalFoodsEatenCount(nextNormalCount);
                const obs = gameMode === 'CLASSIC' ? (LEVELS[level - 1]?.obstacles || []) : gameMode === 'SURVIVAL' ? survivalObstacles : [];
                const nextFood = generateNewFoodPosition(newSnake, obs);
                setFood(nextFood);
              }
            }
          }, 0);
        }
      } else {
        // Pop Tail
        newSnake.pop();
      }

      return newSnake;
    });

    // Schedule next game tick recursively
    if (isPlayingRef.current && !isPaused && activeScreen === 'GAME') {
      const delay = getGameSpeed();
      gameLoopTimeoutRef.current = setTimeout(gameTick, delay);
    }
  }, [
    isPaused,
    activeScreen,
    food,
    score,
    level,
    gameMode,
    isBonusActive,
    normalFoodsEatenCount,
    foodsEatenThisLevel,
    foodsEatenInGame,
    bossFood,
    powerUpItems,
    survivalObstacles,
    invincibilityTimeMs,
    activePowerUps,
    stats,
    triggerGameOver,
    progressToNextLevel,
    generateNewFoodPosition,
    getGameSpeed,
    getScoreMultiplier
  ]);

  // Restart Loop automatically when inputs or parameters change
  useEffect(() => {
    if (gameLoopTimeoutRef.current) clearTimeout(gameLoopTimeoutRef.current);
    if (isPlayingRef.current && !isPaused && activeScreen === 'GAME') {
      const delay = getGameSpeed();
      gameLoopTimeoutRef.current = setTimeout(gameTick, delay);
    }
    return () => {
      if (gameLoopTimeoutRef.current) clearTimeout(gameLoopTimeoutRef.current);
      if (bonusNotificationTimeoutRef.current) clearTimeout(bonusNotificationTimeoutRef.current);
    };
  }, [isPlayingRef, isPaused, activeScreen, getGameSpeed, gameTick]);

  // RequestAnimationFrame high-speed rendering loop at 60fps for crisp smooth visual animations
  useEffect(() => {
    let blinkTimer = 0;
    let localBlink = true;
    let lastTime = performance.now();
    let frameCount = 0;

    const render = () => {
      // Calculate real-time FPS
      const nowTime = performance.now();
      frameCount++;
      if (nowTime - lastTime >= 1000) {
        setFps(Math.round((frameCount * 1000) / (nowTime - lastTime)));
        frameCount = 0;
        lastTime = nowTime;
      }

      const canvas = canvasRef.current;
      if (!canvas) {
        requestRef.current = requestAnimationFrame(render);
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        requestRef.current = requestAnimationFrame(render);
        return;
      }

      // Blinking calculations
      blinkTimer++;
      if (blinkTimer >= 15) {
        localBlink = !localBlink;
        blinkTimer = 0;
      }

      const themeColors = getThemeColors();
      const bg = themeColors.bg;
      const fg = themeColors.fg;
      const glow12 = theme === 'AMBER_WARM' ? 'rgba(255, 176, 0, 0.12)' : theme === 'COSMIC_BLUE' ? 'rgba(72, 202, 228, 0.12)' : theme === 'CYBER_PUNK' ? 'rgba(255, 0, 127, 0.12)' : 'rgba(44, 53, 17, 0.12)';
      const glow25 = theme === 'AMBER_WARM' ? 'rgba(255, 176, 0, 0.25)' : theme === 'COSMIC_BLUE' ? 'rgba(72, 202, 228, 0.25)' : theme === 'CYBER_PUNK' ? 'rgba(255, 0, 127, 0.25)' : 'rgba(44, 53, 17, 0.25)';
      const pausedOverlay = theme === 'AMBER_WARM' ? 'rgba(28, 18, 0, 0.85)' : theme === 'COSMIC_BLUE' ? 'rgba(11, 19, 43, 0.85)' : theme === 'CYBER_PUNK' ? 'rgba(24, 0, 24, 0.85)' : 'rgba(148, 178, 50, 0.85)';

      // Clear Canvas to Authentic LCD Green
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // LCD grid lines / pixel details
      ctx.strokeStyle = fg;
      ctx.lineWidth = 1;

      // 1. Draw outer boundary
      if (gameMode === 'CLASSIC' || gameMode === 'SURVIVAL') {
        ctx.setLineDash([]);
        ctx.strokeRect(0.5, 0.5, CANVAS_WIDTH - 1, CANVAS_HEIGHT - 1);
      } else {
        // Dashed lines for wrapping modes
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(0.5, 0.5, CANVAS_WIDTH - 1, CANVAS_HEIGHT - 1);
      }

      // 2. Draw static level walls/obstacles
      ctx.fillStyle = fg;
      const currentObstacles = gameMode === 'CLASSIC' ? (LEVELS[level - 1]?.obstacles || []) : gameMode === 'SURVIVAL' ? survivalObstacles : [];
      currentObstacles.forEach((obs) => {
        const px = obs.x * CELL_SIZE;
        const py = obs.y * CELL_SIZE;
        ctx.fillRect(px + 1, py + 1, CELL_SIZE - 2, CELL_SIZE - 2);
        // Interior brick hole look
        ctx.fillStyle = bg;
        ctx.fillRect(px + 3, py + 3, CELL_SIZE - 6, CELL_SIZE - 6);
        ctx.fillStyle = fg;
        ctx.fillRect(px + 6, py + 6, CELL_SIZE - 12, CELL_SIZE - 12);
      });

      // 3. Draw Normal or Bonus Food (Blinking)
      if (isBonusActive) {
        const fx = food.x * CELL_SIZE;
        const fy = food.y * CELL_SIZE;
        const centerX = fx + CELL_SIZE / 2;
        const centerY = fy + CELL_SIZE / 2;

        const now = Date.now();
        // Blink every 0.5s: 500ms ON, 500ms OFF
        const isBlinkOn = Math.floor(now / 500) % 2 === 0;

        if (isBlinkOn) {
          // Pulse scale oscillates smoothly between 0.85 and 1.15 at 60 FPS
          const pulseScale = 1.0 + Math.sin(now / 120) * 0.15;
          const baseRadius = CELL_SIZE / 2 - 1;
          const starRadius = baseRadius * pulseScale;

          ctx.save();
          
          // Subtle glow animation - draw semi-transparent circles/rings around the star
          ctx.fillStyle = glow12;
          ctx.beginPath();
          ctx.arc(centerX, centerY, starRadius * 1.8, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = glow25;
          ctx.beginPath();
          ctx.arc(centerX, centerY, starRadius * 1.3, 0, Math.PI * 2);
          ctx.fill();

          // Draw a beautifully defined 5-point Star for retro flair and high-visibility
          ctx.fillStyle = fg;
          ctx.beginPath();
          const points = 5;
          const outerR = starRadius;
          const innerR = starRadius * 0.45;
          for (let i = 0; i < 2 * points; i++) {
            const angle = (i * Math.PI) / points - Math.PI / 2;
            const r = i % 2 === 0 ? outerR : innerR;
            const sx = centerX + Math.cos(angle) * r;
            const sy = centerY + Math.sin(angle) * r;
            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.closePath();
          ctx.fill();

          // Hollow center for retro aesthetic
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.arc(centerX, centerY, starRadius * 0.3, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
        }
      } else {
        if (localBlink) {
          const fx = food.x * CELL_SIZE;
          const fy = food.y * CELL_SIZE;
          // Normal food apple pattern
          ctx.fillStyle = fg;
          // Apple body
          ctx.fillRect(fx + 4, fy + 4, 8, 8);
          ctx.fillRect(fx + 5, fy + 3, 6, 1);
          ctx.fillRect(fx + 5, fy + 12, 6, 1);
          // Stem & Leaf
          ctx.fillRect(fx + 8, fy + 1, 1, 3);
          ctx.fillRect(fx + 9, fy + 2, 2, 1);
          // Shiny apple spot (hollow)
          ctx.fillStyle = bg;
          ctx.fillRect(fx + 6, fy + 5, 2, 2);
        }
      }

      // 4. Draw Boss Food 🍎👑 if Active (moving, gold crown topped)
      if (bossFood) {
        const bx = bossFood.position.x * CELL_SIZE;
        const by = bossFood.position.y * CELL_SIZE;

        // Draw big boss apple
        ctx.fillStyle = fg;
        ctx.fillRect(bx + 2, by + 5, 12, 10);
        ctx.fillRect(bx + 4, by + 4, 8, 1);
        ctx.fillRect(bx + 4, by + 15, 8, 1);

        // Gold Crown on top
        if (localBlink) {
          ctx.fillRect(bx + 3, by + 1, 1, 3); // Left spike
          ctx.fillRect(bx + 8, by + 1, 1, 3); // Middle spike
          ctx.fillRect(bx + 13, by + 1, 1, 3); // Right spike
          ctx.fillRect(bx + 3, by + 3, 11, 1); // Base
        }

        // Inner shine
        ctx.fillStyle = bg;
        ctx.fillRect(bx + 5, by + 7, 2, 3);
      }

      // 5. Draw Power-Up items
      powerUpItems.forEach((pItem) => {
        const px = pItem.position.x * CELL_SIZE;
        const py = pItem.position.y * CELL_SIZE;

        ctx.fillStyle = fg;
        ctx.strokeRect(px + 1.5, py + 1.5, CELL_SIZE - 3, CELL_SIZE - 3);

        // Blinking fill
        if (localBlink) {
          ctx.fillRect(px + 3, py + 3, CELL_SIZE - 6, CELL_SIZE - 6);
          // Draw letter
          ctx.fillStyle = bg;
          ctx.font = 'bold 9px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          let letter = 'P';
          if (pItem.type === 'SPEED_BOOST') letter = 'S';
          if (pItem.type === 'SLOW_MOTION') letter = 'L';
          if (pItem.type === 'DOUBLE_SCORE') letter = 'D';
          if (pItem.type === 'SHIELD') letter = 'H';
          ctx.fillText(letter, px + CELL_SIZE / 2, py + CELL_SIZE / 2);
        }
      });

      // 6. Draw Snake segments
      const hasShield = activePowerUps.some((p) => p.type === 'SHIELD');
      snake.forEach((segment, idx) => {
        const sx = segment.x * CELL_SIZE;
        const sy = segment.y * CELL_SIZE;
        const isHead = idx === 0;

        // Skip drawing some frames if invincible (ghost flicker)
        if (invincibilityTimeMs > 0 && !localBlink) {
          return;
        }

        ctx.fillStyle = fg;
        if (isHead) {
          // Draw head block
          ctx.fillRect(sx + 1, sy + 1, CELL_SIZE - 2, CELL_SIZE - 2);

          // Render eyes looking in active direction
          ctx.fillStyle = bg;
          const dir = directionRef.current;
          if (dir === 'RIGHT') {
            ctx.fillRect(sx + 10, sy + 3, 2, 2);
            ctx.fillRect(sx + 10, sy + 11, 2, 2);
            // pupil
            ctx.fillStyle = fg;
            ctx.fillRect(sx + 11, sy + 4, 1, 1);
            ctx.fillRect(sx + 11, sy + 12, 1, 1);
          } else if (dir === 'LEFT') {
            ctx.fillRect(sx + 4, sy + 3, 2, 2);
            ctx.fillRect(sx + 4, sy + 11, 2, 2);
            // pupil
            ctx.fillStyle = fg;
            ctx.fillRect(sx + 4, sy + 4, 1, 1);
            ctx.fillRect(sx + 4, sy + 12, 1, 1);
          } else if (dir === 'UP') {
            ctx.fillRect(sx + 3, sy + 4, 2, 2);
            ctx.fillRect(sx + 11, sy + 4, 2, 2);
            // pupil
            ctx.fillStyle = fg;
            ctx.fillRect(sx + 4, sy + 4, 1, 1);
            ctx.fillRect(sx + 12, sy + 4, 1, 1);
          } else if (dir === 'DOWN') {
            ctx.fillRect(sx + 3, sy + 10, 2, 2);
            ctx.fillRect(sx + 11, sy + 10, 2, 2);
            // pupil
            ctx.fillStyle = fg;
            ctx.fillRect(sx + 4, sy + 11, 1, 1);
            ctx.fillRect(sx + 12, sy + 11, 1, 1);
          }

          // Glowing Shield Halo
          if (hasShield) {
            ctx.strokeStyle = fg;
            ctx.lineWidth = 1;
            ctx.strokeRect(sx - 2, sy - 2, CELL_SIZE + 4, CELL_SIZE + 4);
          }
        } else {
          // Render body segments based on art style
          if (snakeStyle === 'SOLID') {
            ctx.fillRect(sx + 1, sy + 1, CELL_SIZE - 2, CELL_SIZE - 2);
            // Subtle center hole for aesthetics
            ctx.fillStyle = bg;
            ctx.fillRect(sx + 6, sy + 6, 4, 4);
          } else if (snakeStyle === 'DOTTED') {
            // Checkered pixel pattern
            for (let xOffset = 1; xOffset < CELL_SIZE - 1; xOffset += 2) {
              for (let yOffset = 1; yOffset < CELL_SIZE - 1; yOffset += 2) {
                ctx.fillRect(sx + xOffset, sy + yOffset, 1, 1);
                ctx.fillRect(sx + xOffset + 1, sy + yOffset + 1, 1, 1);
              }
            }
          } else if (snakeStyle === 'CHEVRON') {
            // Draw arrows (> > >) pointing in direction of next segment
            let segDir: Direction = 'RIGHT';
            const prev = snake[idx - 1];
            if (prev) {
              const dx = prev.x - segment.x;
              const dy = prev.y - segment.y;
              if (dx > 0) segDir = 'RIGHT';
              else if (dx < 0) segDir = 'LEFT';
              else if (dy > 0) segDir = 'DOWN';
              else if (dy < 0) segDir = 'UP';
            }

            ctx.fillStyle = fg;
            if (segDir === 'RIGHT') {
              ctx.fillRect(sx + 4, sy + 4, 2, 8);
              ctx.fillRect(sx + 6, sy + 5, 2, 6);
              ctx.fillRect(sx + 8, sy + 6, 2, 4);
              ctx.fillRect(sx + 10, sy + 7, 2, 2);
            } else if (segDir === 'LEFT') {
              ctx.fillRect(sx + 10, sy + 4, 2, 8);
              ctx.fillRect(sx + 8, sy + 5, 2, 6);
              ctx.fillRect(sx + 6, sy + 6, 2, 4);
              ctx.fillRect(sx + 4, sy + 7, 2, 2);
            } else if (segDir === 'DOWN') {
              ctx.fillRect(sx + 4, sy + 4, 8, 2);
              ctx.fillRect(sx + 5, sy + 6, 6, 2);
              ctx.fillRect(sx + 6, sy + 8, 4, 2);
              ctx.fillRect(sx + 7, sy + 10, 2, 2);
            } else if (segDir === 'UP') {
              ctx.fillRect(sx + 4, sy + 10, 8, 2);
              ctx.fillRect(sx + 5, sy + 8, 6, 2);
              ctx.fillRect(sx + 6, sy + 6, 4, 2);
              ctx.fillRect(sx + 7, sy + 4, 2, 2);
            }
          }
        }
      });

      // 7. Update and Draw Particles
      particlesRef.current.forEach((p, idx) => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.03; // Fade

        if (p.life > 0) {
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x, p.y, p.size, p.size);
        }
      });
      // Filter out dead particles
      particlesRef.current = particlesRef.current.filter((p) => p.life > 0);

      // 8. Update and Draw Floating score popups
      ctx.font = 'bold 12px "Share Tech Mono", monospace';
      ctx.textAlign = 'center';
      popupsRef.current.forEach((popup) => {
        popup.y -= 0.8; // Float up
        popup.life -= 0.02; // Fade

        if (popup.life > 0) {
          ctx.fillStyle = popup.color;
          ctx.fillText(popup.text, popup.x, popup.y);
        }
      });
      popupsRef.current = popupsRef.current.filter((popup) => popup.life > 0);

      // 9. Render Paused Screen overlay directly on canvas
      if (isPaused) {
        ctx.fillStyle = pausedOverlay;
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        ctx.fillStyle = fg;
        ctx.font = 'bold 18px "Share Tech Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('GAME PAUSED', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
        ctx.font = '10px "Share Tech Mono", monospace';
        ctx.fillText('Press SPACE or KEY 5 to Resume', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 18);
      }

      requestRef.current = requestAnimationFrame(render);
    };

    requestRef.current = requestAnimationFrame(render);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [activeScreen, food, snake, level, gameMode, isPaused, isBonusActive, bossFood, powerUpItems, survivalObstacles, invincibilityTimeMs, snakeStyle]);

  // Bind Keyboard controls globally
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (activeScreen === 'GAME') {
        const key = e.key;
        const lastDir = lastProcessedDirectionRef.current;

        if ((key === 'ArrowUp' || key === 'w' || key === 'W') && lastDir !== 'DOWN') directionRef.current = 'UP';
        else if ((key === 'ArrowDown' || key === 's' || key === 'S') && lastDir !== 'UP') directionRef.current = 'DOWN';
        else if ((key === 'ArrowLeft' || key === 'a' || key === 'A') && lastDir !== 'RIGHT') directionRef.current = 'LEFT';
        else if ((key === 'ArrowRight' || key === 'd' || key === 'D') && lastDir !== 'LEFT') directionRef.current = 'RIGHT';
        else if (key === ' ' || key === 'p' || key === 'P') {
          e.preventDefault();
          sound.playKey();
          setIsPaused((p) => !p);
        } else if (key === 'Escape') {
          sound.playKey();
          setIsPaused(true);
          if (confirm('Exit game and save progress to statistics?')) {
            isPlayingRef.current = false;
            let normalFoodEaten = foodsEatenThisLevel;
            if (gameMode !== 'CLASSIC') normalFoodEaten = foodsEatenInGame;
            updateStatsAndSave(score, level, normalFoodEaten, 0, 0);
            setActiveScreen('MENU');
          } else {
            setIsPaused(false);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeScreen, lastProcessedDirectionRef, foodsEatenThisLevel, foodsEatenInGame, gameMode, score, level, updateStatsAndSave]);

  // Restart/Clear High Scores
  const handleResetHighScores = () => {
    if (confirm('Are you sure you want to reset all High Scores and statistics?')) {
      sound.playKey();
      localStorage.removeItem('snake_xenzia_high_scores_v2');
      localStorage.removeItem('snake_xenzia_stats_v2');
      localStorage.removeItem('snake_xenzia_achievements_v2');
      setHighScores([]);
      setStats(DEFAULT_STATS);
      setAchievements(DEFAULT_ACHIEVEMENTS);
      alert('High Scores, Stats and Achievements cleared successfully!');
    }
  };

  // Native touch vibration helper with safety check
  const triggerVibrate = (pattern: number | number[]) => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(pattern);
      } catch (e) {
        // ignore
      }
    }
  };

  // Swipe Touch Controls
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (activeScreen === 'GAME' && !isPaused && isPlayingRef.current) {
      if (e.cancelable) {
        e.preventDefault();
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance < swipeSensitivity) return;

    const lastDir = lastProcessedDirectionRef.current;
    if (Math.abs(dx) > Math.abs(dy)) {
      // Horizontal swipe
      if (dx > 0 && lastDir !== 'LEFT') {
        directionRef.current = 'RIGHT';
      } else if (dx < 0 && lastDir !== 'RIGHT') {
        directionRef.current = 'LEFT';
      }
    } else {
      // Vertical swipe
      if (dy > 0 && lastDir !== 'UP') {
        directionRef.current = 'DOWN';
      } else if (dy < 0 && lastDir !== 'DOWN') {
        directionRef.current = 'UP';
      }
    }
  };

  const handleDpadPress = (dir: Direction) => {
    sound.playKey();
    const lastDir = lastProcessedDirectionRef.current;
    if (dir === 'UP' && lastDir !== 'DOWN') directionRef.current = 'UP';
    else if (dir === 'DOWN' && lastDir !== 'UP') directionRef.current = 'DOWN';
    else if (dir === 'LEFT' && lastDir !== 'RIGHT') directionRef.current = 'LEFT';
    else if (dir === 'RIGHT' && lastDir !== 'LEFT') directionRef.current = 'RIGHT';
  };

  const handleToggleFullscreen = () => {
    sound.playKey();
    if (typeof document !== 'undefined') {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen()
          .then(() => setIsFullscreen(true))
          .catch((err) => {
            console.warn('Error enabling fullscreen:', err);
          });
      } else {
        document.exitFullscreen()
          .then(() => setIsFullscreen(false))
          .catch((err) => {
            console.warn('Error exiting fullscreen:', err);
          });
      }
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-mono flex flex-col antialiased selection:bg-lime-500/20 selection:text-lime-400">
      
      {/* 1. ARCHITECTURE HEADER / BRANDING - Hide during active gameplay */}
      {activeScreen !== 'GAME' && (
        <header className="border-b border-zinc-800 bg-zinc-900/50 backdrop-blur px-6 py-4 flex items-center justify-between sticky top-0 z-40">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-lime-500/10 to-emerald-500/10 rounded-lg border border-lime-500/20 shadow-md shadow-lime-500/5 animate-pulse">
              <Crown className="w-6 h-6 text-lime-400" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-lime-400 to-emerald-400 bg-clip-text text-transparent">
                SNAKE XENZIA
              </h1>
              <p className="text-xs text-zinc-500 font-medium">Modern Retro Arcade Game Console</p>
            </div>
          </div>

          {/* Console Global Settings Controls */}
          <div className="flex items-center gap-2">
            {/* Sound toggle button */}
            <button
              onClick={handleMuteToggle}
              title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
              className={`p-2.5 rounded-lg border transition-all duration-200 cursor-pointer ${
                isMuted
                  ? 'bg-zinc-800/50 border-zinc-700/50 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                  : 'bg-lime-950/40 border-lime-800/40 text-lime-400 hover:bg-lime-900/40 hover:text-lime-300'
              }`}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {/* Fullscreen toggle button */}
            <button
              onClick={handleToggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className={`p-2.5 rounded-lg border transition-all duration-200 cursor-pointer ${
                isFullscreen
                  ? 'bg-purple-950/40 border-purple-800/40 text-purple-400 hover:bg-purple-900/40 hover:text-purple-300'
                  : 'bg-zinc-800/50 border-zinc-700/50 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                {isFullscreen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 9L4 4m0 0l3.5 0M4 4l0 3.5m11 1.5l5-5m0 0h-3.5m3.5 0v3.5M9 15l-5 5m0 0h3.5m-3.5 0v-3.5m11-1.5l5 5m0 0h-3.5m3.5 0v-3.5" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V4h4m12 4V4h-4M4 16v4h4m12-4v4h-4" />
                )}
              </svg>
            </button>

            {/* Quick Info Menu short-cut */}
            <button
              onClick={() => {
                sound.playKey();
                setActiveScreen(activeScreen === 'ABOUT' ? 'MENU' : 'ABOUT');
              }}
              className="p-2.5 rounded-lg border bg-zinc-800/50 border-zinc-700/50 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 cursor-pointer"
              title="About the Game"
            >
              <Info className="w-4 h-4" />
            </button>
          </div>
        </header>
      )}

      {/* 2. MAIN CORE LAYOUT SYSTEM */}
      <main className={`flex-1 w-full mx-auto p-4 md:p-6 grid grid-cols-1 ${activeScreen === 'GAME' ? 'max-w-4xl lg:grid-cols-1 justify-center' : 'max-w-7xl lg:grid-cols-4'} gap-6 overflow-hidden`}>
        
        {/* LEFT COLUMN: PRIMARY INTERACTIVE ARCADE BOARD & SCREENS */}
        <div className={activeScreen === 'GAME' ? 'col-span-1 flex flex-col items-center justify-center' : 'lg:col-span-3 flex flex-col justify-between gap-4'}>
          
          {/* LCD Gameplay Frame Chassis container */}
          <div className="flex-1 bg-zinc-900 rounded-2xl border border-zinc-800 shadow-2xl p-6 flex flex-col relative overflow-hidden group">
            
            {/* Retro overlay scanner line effect */}
            <div className="absolute inset-0 bg-gradient-to-b from-zinc-950/10 via-transparent to-zinc-950/5 pointer-events-none z-10 rounded-2xl"></div>

            {/* A. STARTUP INTROSCREEN */}
            {activeScreen === 'STARTUP' && (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 bg-[#94b232] text-[#2c3511] rounded-xl relative select-none">
                <div className="scanline"></div>
                <div className="pixel-grid absolute inset-0 rounded-xl opacity-20"></div>

                {/* Hand shaking visual simulation */}
                <div className="text-4xl font-extrabold tracking-widest uppercase mb-4 text-[#2c3511] lcd-glow">
                  NOKIA
                </div>
                <div className="flex gap-12 items-center justify-center my-6 shake-anim">
                  <span className="text-5xl font-lcd">🤝</span>
                </div>
                <p className="text-sm tracking-wide font-extrabold uppercase animate-pulse">
                  Connecting Lifestyle...
                </p>
                <div className="absolute bottom-6 text-[10px] opacity-70">
                  Hold on, loading retro sound chip...
                </div>
              </div>
            )}

            {/* B. MAIN INTERACTIVE ARCADE MENU */}
            {activeScreen === 'MENU' && (
              <div className="flex-1 flex flex-col justify-between py-2 relative min-h-[500px]">
                
                {/* Subtle pixel grid background animation */}
                <div className="absolute inset-0 pointer-events-none opacity-[0.03] bg-[linear-gradient(to_right,#808080_1px,transparent_1px),linear-gradient(to_bottom,#808080_1px,transparent_1px)] bg-[size:24px_24px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] animate-[pulse_8s_infinite]"></div>

                {/* Menu Header banner */}
                <div className="text-center py-6 border-b border-zinc-800/80 relative z-10">
                  <div className="inline-block px-3 py-1 bg-lime-500/10 border border-lime-500/20 rounded-full text-[10px] text-lime-400 font-bold tracking-widest uppercase mb-2 animate-pulse">
                    🎮 INSERT COIN TO PLAY 🕹️
                  </div>
                  <h2 className="text-4xl font-extrabold tracking-widest uppercase bg-gradient-to-r from-lime-400 via-emerald-400 to-teal-400 bg-clip-text text-transparent drop-shadow-[0_4px_12px_rgba(132,204,22,0.15)] font-mono">
                    SNAKE XENZIA
                  </h2>
                  <p className="text-zinc-500 text-xs mt-1 uppercase font-semibold tracking-widest">Premium Retro Arcade System v2.0</p>
                </div>

                {/* Grid Menu Selections */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 py-8 my-auto relative z-10">
                  
                  {/* Card 1: Play Game */}
                  <button
                    onClick={() => {
                      sound.playKey();
                      setActiveScreen('MODE_SELECT');
                    }}
                    className="group relative flex flex-col justify-between p-5 rounded-2xl bg-gradient-to-br from-lime-950/20 to-emerald-950/5 border border-lime-800/30 hover:border-lime-400/80 text-left transition-all duration-300 shadow-lg shadow-lime-950/10 hover:shadow-[0_0_20px_rgba(132,204,22,0.2)] hover:-translate-y-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="p-3 bg-lime-500/10 rounded-xl border border-lime-500/20 group-hover:bg-lime-500/20 group-hover:border-lime-400 transition-colors">
                        <Gamepad2 className="w-6 h-6 text-lime-400" />
                      </div>
                      <span className="text-[9px] font-bold text-lime-500/70 group-hover:text-lime-400 bg-lime-500/5 px-2 py-0.5 rounded border border-lime-500/10">READY</span>
                    </div>
                    <div>
                      <div className="font-extrabold text-sm uppercase tracking-wider text-lime-300 group-hover:text-lime-200 transition-colors">PLAY GAME</div>
                      <div className="text-[11px] text-zinc-500 group-hover:text-zinc-400 mt-1 leading-normal">Launch high speed mission challenges</div>
                    </div>
                  </button>

                  {/* Card 2: Game Modes */}
                  <button
                    onClick={() => {
                      sound.playKey();
                      setActiveScreen('GAME_MODES_INFO');
                    }}
                    className="group relative flex flex-col justify-between p-5 rounded-2xl bg-gradient-to-br from-cyan-950/20 to-teal-950/5 border border-cyan-800/30 hover:border-cyan-400/80 text-left transition-all duration-300 shadow-lg shadow-cyan-950/10 hover:shadow-[0_0_20px_rgba(34,211,238,0.2)] hover:-translate-y-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="p-3 bg-cyan-500/10 rounded-xl border border-cyan-500/20 group-hover:bg-cyan-500/20 group-hover:border-cyan-400 transition-colors">
                        <HelpCircle className="w-6 h-6 text-cyan-400" />
                      </div>
                      <span className="text-[9px] font-bold text-cyan-500/70 group-hover:text-cyan-400 bg-cyan-500/5 px-2 py-0.5 rounded border border-cyan-500/10">RULES</span>
                    </div>
                    <div>
                      <div className="font-extrabold text-sm uppercase tracking-wider text-cyan-300 group-hover:text-cyan-200 transition-colors">GAME MODES</div>
                      <div className="text-[11px] text-zinc-500 group-hover:text-zinc-400 mt-1 leading-normal">Learn rules of Classic, Survival, and more</div>
                    </div>
                  </button>

                  {/* Card 3: Achievements */}
                  <button
                    onClick={() => {
                      sound.playKey();
                      setActiveScreen('ACHIEVEMENTS');
                    }}
                    className="group relative flex flex-col justify-between p-5 rounded-2xl bg-gradient-to-br from-purple-950/20 to-fuchsia-950/5 border border-purple-800/30 hover:border-purple-400/80 text-left transition-all duration-300 shadow-lg shadow-purple-950/10 hover:shadow-[0_0_20px_rgba(192,132,252,0.2)] hover:-translate-y-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="p-3 bg-purple-500/10 rounded-xl border border-purple-500/20 group-hover:bg-purple-500/20 group-hover:border-purple-400 transition-colors">
                        <Trophy className="w-6 h-6 text-purple-400" />
                      </div>
                      <span className="text-[9px] font-bold text-purple-500/70 group-hover:text-purple-400 bg-purple-500/5 px-2 py-0.5 rounded border border-purple-500/10">BADGES</span>
                    </div>
                    <div>
                      <div className="font-extrabold text-sm uppercase tracking-wider text-purple-300 group-hover:text-purple-200 transition-colors">ACHIEVEMENTS</div>
                      <div className="text-[11px] text-zinc-500 group-hover:text-zinc-400 mt-1 leading-normal">Unlock 10 retro milestones and awards</div>
                    </div>
                  </button>

                  {/* Card 4: Statistics */}
                  <button
                    onClick={() => {
                      sound.playKey();
                      setActiveScreen('STATS');
                    }}
                    className="group relative flex flex-col justify-between p-5 rounded-2xl bg-gradient-to-br from-amber-950/20 to-orange-950/5 border border-amber-800/30 hover:border-amber-400/80 text-left transition-all duration-300 shadow-lg shadow-amber-950/10 hover:shadow-[0_0_20px_rgba(251,191,36,0.2)] hover:-translate-y-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="p-3 bg-amber-500/10 rounded-xl border border-amber-500/20 group-hover:bg-amber-500/20 group-hover:border-amber-400 transition-colors">
                        <Activity className="w-6 h-6 text-amber-400" />
                      </div>
                      <span className="text-[9px] font-bold text-amber-500/70 group-hover:text-amber-400 bg-amber-500/5 px-2 py-0.5 rounded border border-amber-500/10">TELEMETRY</span>
                    </div>
                    <div>
                      <div className="font-extrabold text-sm uppercase tracking-wider text-amber-300 group-hover:text-amber-200 transition-colors">STATISTICS</div>
                      <div className="text-[11px] text-zinc-500 group-hover:text-zinc-400 mt-1 leading-normal">Analyze total plays, scores & food counts</div>
                    </div>
                  </button>

                  {/* Card 5: Settings */}
                  <button
                    onClick={() => {
                      sound.playKey();
                      setActiveScreen('SETTINGS');
                    }}
                    className="group relative flex flex-col justify-between p-5 rounded-2xl bg-gradient-to-br from-indigo-950/20 to-blue-950/5 border border-indigo-800/30 hover:border-indigo-400/80 text-left transition-all duration-300 shadow-lg shadow-indigo-950/10 hover:shadow-[0_0_20px_rgba(129,140,248,0.2)] hover:-translate-y-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="p-3 bg-indigo-500/10 rounded-xl border border-indigo-500/20 group-hover:bg-indigo-500/20 group-hover:border-indigo-400 transition-colors">
                        <Sliders className="w-6 h-6 text-indigo-400" />
                      </div>
                      <span className="text-[9px] font-bold text-indigo-500/70 group-hover:text-indigo-400 bg-indigo-500/5 px-2 py-0.5 rounded border border-indigo-500/10">CONSOLE</span>
                    </div>
                    <div>
                      <div className="font-extrabold text-sm uppercase tracking-wider text-indigo-300 group-hover:text-indigo-200 transition-colors">SETTINGS</div>
                      <div className="text-[11px] text-zinc-500 group-hover:text-zinc-400 mt-1 leading-normal">Adjust volume, themes, FPS & vibration</div>
                    </div>
                  </button>

                  {/* Card 6: High Scores */}
                  <button
                    onClick={() => {
                      sound.playKey();
                      setActiveScreen('HIGH_SCORES');
                    }}
                    className="group relative flex flex-col justify-between p-5 rounded-2xl bg-gradient-to-br from-yellow-950/20 to-amber-950/5 border border-yellow-800/30 hover:border-yellow-400/80 text-left transition-all duration-300 shadow-lg shadow-yellow-950/10 hover:shadow-[0_0_20px_rgba(250,204,21,0.2)] hover:-translate-y-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="p-3 bg-yellow-500/10 rounded-xl border border-yellow-500/20 group-hover:bg-yellow-500/20 group-hover:border-yellow-400 transition-colors">
                        <Crown className="w-6 h-6 text-yellow-400" />
                      </div>
                      <span className="text-[9px] font-bold text-yellow-500/70 group-hover:text-yellow-400 bg-yellow-500/5 px-2 py-0.5 rounded border border-yellow-500/10">LEADER</span>
                    </div>
                    <div>
                      <div className="font-extrabold text-sm uppercase tracking-wider text-yellow-300 group-hover:text-yellow-200 transition-colors">HIGH SCORES</div>
                      <div className="text-[11px] text-zinc-500 group-hover:text-zinc-400 mt-1 leading-normal">Inspect local Nokia high score champion board</div>
                    </div>
                  </button>

                  {/* Card 7: Exit System */}
                  <button
                    onClick={() => {
                      sound.playKey();
                      setActiveScreen('SHUTDOWN');
                    }}
                    className="group relative flex flex-col justify-between p-5 rounded-2xl bg-gradient-to-br from-rose-950/20 to-red-950/5 border border-rose-800/30 hover:border-rose-500/80 text-left transition-all duration-300 shadow-lg shadow-rose-950/10 hover:shadow-[0_0_20px_rgba(244,63,94,0.2)] hover:-translate-y-1 md:col-span-2 lg:col-span-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-rose-500/10 rounded-xl border border-rose-500/20 group-hover:bg-rose-500/20 group-hover:border-rose-500 transition-colors">
                        <Power className="w-6 h-6 text-rose-400" />
                      </div>
                      <div>
                        <div className="font-extrabold text-sm uppercase tracking-wider text-rose-300 group-hover:text-rose-200 transition-colors">EXIT CONSOLE</div>
                        <div className="text-[11px] text-zinc-500 group-hover:text-zinc-400 mt-0.5 leading-normal">Safely shut down the virtual Nokia cabinet</div>
                      </div>
                    </div>
                  </button>

                </div>

                {/* Bottom utilities row */}
                <div className="border-t border-zinc-800/80 pt-4 flex items-center justify-between gap-2 flex-wrap relative z-10">
                  <span className="text-[10px] text-zinc-500 uppercase font-semibold">🎮 Nokia Emulator Cabinet Online</span>
                  <button
                    onClick={handleResetHighScores}
                    className="text-[11px] text-rose-500/70 hover:text-rose-400 font-extrabold hover:underline uppercase transition-all cursor-pointer"
                  >
                    Clear Game Save File
                  </button>
                </div>

              </div>
            )}

            {/* B2. MODE SELECT SCREEN */}
            {activeScreen === 'MODE_SELECT' && (
              <div className="flex-1 flex flex-col justify-between py-4 max-w-2xl mx-auto w-full relative z-10">
                <div className="text-center mb-4">
                  <div className="inline-block px-3 py-0.5 bg-cyan-500/10 border border-cyan-500/20 rounded-full text-[9px] text-cyan-400 font-bold tracking-widest uppercase mb-1">
                    STEP 1: MODE SELECTOR
                  </div>
                  <h2 className="text-2xl font-extrabold uppercase text-cyan-400 tracking-wider">CHOOSE GAME MODE</h2>
                  <p className="text-zinc-500 text-xs mt-1">Each mode features unique rules, power-ups, and speed dynamics</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
                  {[
                    {
                      val: 'CLASSIC',
                      title: 'Classic Mode',
                      icon: <Gamepad2 className="w-5 h-5 text-lime-400" />,
                      border: 'border-lime-500/20 hover:border-lime-400',
                      glow: 'hover:shadow-[0_0_15px_rgba(132,204,22,0.15)] bg-lime-950/5',
                      desc: 'Eat apples to grow. Classic walls are solid. Gain points, progress through 10 distinct level maze designs.'
                    },
                    {
                      val: 'ENDLESS',
                      title: 'Endless Loop',
                      icon: <Clock className="w-5 h-5 text-cyan-400" />,
                      border: 'border-cyan-500/20 hover:border-cyan-400',
                      glow: 'hover:shadow-[0_0_15px_rgba(34,211,238,0.15)] bg-cyan-950/5',
                      desc: 'Screen wrapping enabled! Pass through borders to wrap around. Includes Ghost Mode tail-evasion items.'
                    },
                    {
                      val: 'TIME_ATTACK',
                      title: 'Time Attack',
                      icon: <Trophy className="w-5 h-5 text-amber-400" />,
                      border: 'border-amber-500/20 hover:border-amber-400',
                      glow: 'hover:shadow-[0_0_15px_rgba(251,191,36,0.15)] bg-amber-950/5',
                      desc: '60-second countdown match! Eat foods to earn score bonuses and extend your remaining session timer.'
                    },
                    {
                      val: 'SURVIVAL',
                      title: 'Survival Arena',
                      icon: <Skull className="w-5 h-5 text-rose-400" />,
                      border: 'border-rose-500/20 hover:border-rose-400',
                      glow: 'hover:shadow-[0_0_15px_rgba(244,63,94,0.15)] bg-rose-950/5',
                      desc: 'Intense hazard layout! Random static obstacles spawn dynamically on the map. Consume shields to survive.'
                    }
                  ].map((item) => (
                    <button
                      key={item.val}
                      onClick={() => {
                        sound.playKey();
                        setGameMode(item.val as GameMode);
                        setActiveScreen('DIFFICULTY_SELECT');
                      }}
                      className={`group p-5 rounded-2xl border ${item.border} ${item.glow} text-left flex items-start gap-4 transition-all duration-300 hover:-translate-y-0.5 cursor-pointer`}
                    >
                      <div className="p-2.5 bg-zinc-800/80 rounded-xl border border-zinc-700/50 group-hover:bg-zinc-800 transition-colors shrink-0">
                        {item.icon}
                      </div>
                      <div>
                        <div className="font-extrabold text-sm text-zinc-100 group-hover:text-cyan-300 transition-colors">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-zinc-500 group-hover:text-zinc-400 mt-1 leading-normal">
                          {item.desc}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="flex gap-3 mt-4">
                  <button
                    onClick={() => {
                      sound.playKey();
                      setActiveScreen('MENU');
                    }}
                    className="py-2.5 w-full bg-zinc-800/60 hover:bg-zinc-800 border border-zinc-700/50 hover:border-zinc-600 rounded-xl text-xs font-bold text-zinc-300 flex items-center justify-center gap-1 cursor-pointer transition-all"
                  >
                    <ArrowLeft className="w-4 h-4" /> BACK TO MENU
                  </button>
                </div>
              </div>
            )}

            {/* B3. GAME MODES INFO SCREEN */}
            {activeScreen === 'GAME_MODES_INFO' && (
              <div className="flex-1 flex flex-col justify-between py-4 max-w-2xl mx-auto w-full relative z-10">
                <div className="text-center mb-4">
                  <h2 className="text-2xl font-extrabold uppercase text-cyan-400 tracking-wider">GAME MODE TELEMETRY</h2>
                  <p className="text-zinc-500 text-xs mt-1">Full breakdown of the active Nokia Snake engine rules</p>
                </div>

                <div className="space-y-4 max-h-[350px] overflow-y-auto pr-2 py-2">
                  <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-lime-400 text-sm font-bold font-mono">■ CLASSIC</span>
                      <span className="text-[10px] text-zinc-500 bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800 font-bold font-mono">10 DISTINCT LEVELS</span>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-relaxed font-mono">
                      Solid walls are fatal. Reach score milestones to level up. Standard levels have increasingly intricate obstacles (like blocks, pillars, and dual split gates) requiring spatial precision.
                    </p>
                  </div>

                  <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-cyan-400 text-sm font-bold font-mono">■ ENDLESS LOOP</span>
                      <span className="text-[10px] text-zinc-500 bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800 font-bold font-mono">SCREEN WRAPPING</span>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-relaxed font-mono">
                      No solid perimeter walls! Exiting from any board border wraps the snake back on the opposing screen edge. Speed scales higher based on score, and special items spawn to protect your tail.
                    </p>
                  </div>

                  <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-amber-400 text-sm font-bold font-mono">■ TIME ATTACK</span>
                      <span className="text-[10px] text-zinc-500 bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800 font-bold font-mono">COUNTDOWN CLOCK</span>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-relaxed font-mono">
                      60 seconds timer ticks down. Eat normal food to add +3s, eat bonus stars for +5s, and collect speed boosters. Your absolute focus is high scores before the clock runs out of seconds.
                    </p>
                  </div>

                  <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-rose-400 text-sm font-bold font-mono">■ SURVIVAL ARENA</span>
                      <span className="text-[10px] text-zinc-500 bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800 font-bold font-mono">DYNAMIC OBSTACLES</span>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-relaxed font-mono">
                      Random solid barrier columns are generated on the game board as time moves forward. Survival requires picking up shield power-ups that guard you against one crash collision.
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => {
                    sound.playKey();
                    setActiveScreen('MENU');
                  }}
                  className="py-2.5 w-full mt-4 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-xl text-xs font-bold text-zinc-300 flex items-center justify-center gap-1 cursor-pointer transition-all"
                >
                  <ArrowLeft className="w-4 h-4" /> BACK TO MENU
                </button>
              </div>
            )}

            {/* B4. SHUTDOWN SCREEN */}
            {activeScreen === 'SHUTDOWN' && (
              <div className="flex-1 flex flex-col items-center justify-center p-6 bg-black rounded-xl relative select-none min-h-[500px]">
                {/* Horizontal line CRT collapse effect simulation */}
                <div className="absolute top-1/2 left-4 right-4 h-[2px] bg-white opacity-40 shadow-[0_0_8px_#fff] animate-[pulse_0.1s_infinite]"></div>
                
                <div className="text-center relative z-10 flex flex-col items-center">
                  <div className="w-10 h-10 rounded-full border-2 border-red-950 bg-red-950/20 flex items-center justify-center animate-ping mb-6">
                    <div className="w-3 h-3 rounded-full bg-red-600 shadow-[0_0_10px_#dc2626]"></div>
                  </div>
                  <h2 className="text-xl font-extrabold text-zinc-700 uppercase tracking-widest font-mono">SYSTEM STANDBY</h2>
                  <p className="text-zinc-500 text-xs mt-1">Virtually Shut Down • Blinking standby LED active</p>
                  
                  <button
                    onClick={() => {
                      sound.playKey();
                      setActiveScreen('MENU');
                    }}
                    className="mt-8 px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 rounded-xl text-xs font-bold text-zinc-400 hover:text-zinc-200 transition-all cursor-pointer"
                  >
                    🔌 REBOOT CONSOLE
                  </button>
                </div>
              </div>
            )}

            {/* C. DIFFICULTY SELECT SCREEN */}
            {activeScreen === 'DIFFICULTY_SELECT' && (
              <div className="flex-1 flex flex-col justify-between py-4 max-w-md mx-auto w-full relative z-10">
                <div className="text-center mb-4">
                  <div className="inline-block px-3 py-1 bg-amber-500/10 border border-amber-500/20 rounded-full text-[9px] text-amber-400 font-bold tracking-widest uppercase mb-1">
                    STEP 2: VELOCITY BIOS
                  </div>
                  <h2 className="text-2xl font-extrabold uppercase text-amber-400 tracking-wider">SELECT DIFFICULTY</h2>
                  <p className="text-zinc-500 text-xs mt-1">Core clock tick determines the movement speed delay</p>
                </div>

                <div className="flex flex-col gap-3.5 py-4">
                  {[
                    { 
                      val: 'SLOW', 
                      label: 'EASY CHALLENGE', 
                      desc: 'A relaxed pacing, perfect for mastering tight maze layouts.', 
                      speed: '150ms clock (6.7 moves/sec)',
                      mult: '1.0x Multiplier',
                      color: 'border-green-500/20 hover:border-green-400 text-green-400 bg-green-950/5'
                    },
                    { 
                      val: 'MEDIUM', 
                      label: 'MEDIUM STANDARD', 
                      desc: 'The legendary Nokia speed. Well-balanced risk and reward.', 
                      speed: '100ms clock (10.0 moves/sec)',
                      mult: '1.5x Multiplier',
                      color: 'border-yellow-500/20 hover:border-yellow-400 text-yellow-400 bg-yellow-950/5'
                    },
                    { 
                      val: 'FAST', 
                      label: 'HARD EXTREME', 
                      desc: 'Lightning velocity. Absolute reflexes required to survive.', 
                      speed: '70ms clock (14.3 moves/sec)',
                      mult: '2.0x Multiplier',
                      color: 'border-rose-500/20 hover:border-rose-400 text-rose-400 bg-rose-950/5'
                    }
                  ].map((item) => (
                    <button
                      key={item.val}
                      onClick={() => {
                        sound.playKey();
                        handleStartGame(gameMode, item.val as Difficulty);
                      }}
                      className={`group p-4 rounded-2xl border ${item.color} text-left flex flex-col gap-2 transition-all duration-300 hover:-translate-y-0.5 cursor-pointer`}
                    >
                      <div className="flex justify-between items-center w-full">
                        <span className="font-extrabold text-sm uppercase tracking-wide group-hover:text-amber-300 transition-colors">
                          {item.label}
                        </span>
                        <span className="px-2.5 py-0.5 bg-zinc-950 border border-zinc-800 rounded-md text-[10px] font-extrabold">
                          {item.mult}
                        </span>
                      </div>
                      
                      <p className="text-zinc-400 text-[11px] leading-normal">
                        {item.desc}
                      </p>

                      <div className="flex items-center gap-1 text-[9px] text-zinc-500 font-mono mt-1 pt-1.5 border-t border-zinc-900/50">
                        <span>⚡ SPEED LIMIT:</span>
                        <span className="text-zinc-300 font-bold">{item.speed}</span>
                      </div>
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => {
                    sound.playKey();
                    setActiveScreen('MODE_SELECT');
                  }}
                  className="py-2.5 w-full bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-xl text-xs font-bold text-zinc-300 flex items-center justify-center gap-1 cursor-pointer mt-2"
                >
                  <ArrowLeft className="w-4 h-4" /> BACK TO MODES
                </button>
              </div>
            )}

            {/* D. PLAYABLE GAME SCREEN */}
            {activeScreen === 'GAME' && (
              <div
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                className="flex-1 flex flex-col h-full relative touch-none select-none"
              >
                
                {/* LCD Top Status Panel */}
                <div className="flex flex-col border-b border-zinc-800 pb-3 mb-3">
                  <div className="flex justify-between items-center text-sm font-extrabold px-1 text-zinc-200">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 bg-lime-500/10 text-lime-400 border border-lime-500/20 rounded-md text-xs">
                        {gameMode.replace('_', ' ')}
                      </span>
                      {gameMode === 'CLASSIC' && (
                        <span className="text-zinc-400">Lvl {level}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-lg">
                      <div className="flex items-center gap-1.5">
                        <span className="text-zinc-500 text-xs">SCORE:</span>
                        <span className="text-lime-400 font-extrabold font-mono">{score}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center text-xs text-zinc-500 px-1 mt-1.5">
                    <div>
                      Multiplier: <span className="text-zinc-300 font-extrabold">{getScoreMultiplier().toFixed(1)}x</span>
                    </div>

                    <div className="flex items-center gap-2 font-extrabold">
                      {/* Boss timer */}
                      {bossFood && (
                        <span className="text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-md flex items-center gap-1 animate-pulse">
                          👑 BOSS IN: {Math.ceil(bossFood.timeLeftMs / 1000)}s
                        </span>
                      )}

                      {/* Time Attack timer */}
                      {gameMode === 'TIME_ATTACK' && (
                        <span className="text-orange-400 bg-orange-500/10 border border-orange-500/20 px-2 py-0.5 rounded-md flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> TIME: {timeAttackSeconds}s
                        </span>
                      )}

                      {/* Survival timer */}
                      {gameMode === 'SURVIVAL' && (
                        <span className="text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded-md flex items-center gap-1">
                          ⏱️ SURVIVED: {survivalTimeSeconds}s
                        </span>
                      )}

                      {/* Bonus Food indicator */}
                      {isBonusActive ? (
                        <span className="text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-md flex items-center gap-1 animate-pulse">
                          🌟 BONUS STAR: {bonusTimeLeftSeconds}s
                        </span>
                      ) : (
                        gameMode === 'CLASSIC' && (
                          <span className="text-zinc-400">
                            Food: {foodsEatenThisLevel}/{LEVELS[level - 1]?.targetScore || 10}
                          </span>
                        )
                      )}
                    </div>
                  </div>
                </div>

                {/* Render Canvas centrally taking up rest of space */}
                <div className="flex-1 flex items-center justify-center relative p-1 bg-zinc-950/40 rounded-xl border border-zinc-800/80">
                  <div className="relative w-full max-w-2xl overflow-hidden shadow-2xl rounded-lg">
                    
                    {/* The primary rendering board */}
                    <canvas
                      ref={canvasRef}
                      width={CANVAS_WIDTH}
                      height={CANVAS_HEIGHT}
                      className="border border-[#2c3511]/50 bg-[#94b232] pixelated w-full h-auto object-contain block select-none"
                    />

                    {/* Scanlines overlay for retro CRT aesthetic texture */}
                    <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.12)_50%)] bg-[size:100%_4px] pointer-events-none z-10 opacity-40"></div>

                    {/* Floating Top-Center Notification */}
                    <div
                      className={`absolute top-4 left-1/2 -translate-x-1/2 z-30 transition-all duration-300 transform pointer-events-none ${
                        showBonusNotification
                          ? 'opacity-100 translate-y-0 scale-100'
                          : 'opacity-0 -translate-y-2 scale-95'
                      }`}
                    >
                      <div className="bg-[#2c3511] text-[#94b232] border border-[#2c3511] px-4 py-1.5 text-center font-extrabold text-[11px] tracking-wider uppercase rounded-lg shadow-lg flex items-center gap-1.5 select-none">
                        <span>⭐</span>
                        <span>BONUS STAR APPEARED!</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Virtual Mobile D-Pad Control Chassis */}
                {(dpadPreference === 'SHOW' || (dpadPreference === 'AUTO' && isTouchDevice)) && (
                  <div className="mt-4 flex flex-col items-center justify-center select-none">
                    <div className="grid grid-cols-3 gap-2 w-44">
                      {/* Empty cell */}
                      <div></div>
                      
                      {/* UP button */}
                      <button
                        onMouseDown={() => handleDpadPress('UP')}
                        onTouchStart={(e) => {
                          e.preventDefault();
                          handleDpadPress('UP');
                        }}
                        className="w-12 h-12 flex items-center justify-center rounded-xl bg-zinc-800/80 border border-zinc-700/60 active:bg-lime-500/30 active:border-lime-500 text-zinc-300 active:text-lime-400 font-extrabold shadow-lg select-none cursor-pointer text-sm"
                        id="dpad-up"
                      >
                        ▲
                      </button>
                      
                      {/* Empty cell */}
                      <div></div>

                      {/* LEFT button */}
                      <button
                        onMouseDown={() => handleDpadPress('LEFT')}
                        onTouchStart={(e) => {
                          e.preventDefault();
                          handleDpadPress('LEFT');
                        }}
                        className="w-12 h-12 flex items-center justify-center rounded-xl bg-zinc-800/80 border border-zinc-700/60 active:bg-lime-500/30 active:border-lime-500 text-zinc-300 active:text-lime-400 font-extrabold shadow-lg select-none cursor-pointer text-sm"
                        id="dpad-left"
                      >
                        ◀
                      </button>

                      {/* PAUSE button in the center */}
                      <button
                        onClick={() => {
                          sound.playKey();
                          setIsPaused((p) => !p);
                        }}
                        className="w-12 h-12 flex items-center justify-center rounded-xl bg-zinc-900 border border-zinc-800 active:bg-lime-500/20 active:border-lime-500/50 text-zinc-500 active:text-lime-400 font-bold select-none cursor-pointer text-[10px]"
                        id="dpad-pause"
                      >
                        {isPaused ? '▶' : '⏸'}
                      </button>

                      {/* RIGHT button */}
                      <button
                        onMouseDown={() => handleDpadPress('RIGHT')}
                        onTouchStart={(e) => {
                          e.preventDefault();
                          handleDpadPress('RIGHT');
                        }}
                        className="w-12 h-12 flex items-center justify-center rounded-xl bg-zinc-800/80 border border-zinc-700/60 active:bg-lime-500/30 active:border-lime-500 text-zinc-300 active:text-lime-400 font-extrabold shadow-lg select-none cursor-pointer text-sm"
                        id="dpad-right"
                      >
                        ▶
                      </button>

                      {/* Empty cell */}
                      <div></div>

                      {/* DOWN button */}
                      <button
                        onMouseDown={() => handleDpadPress('DOWN')}
                        onTouchStart={(e) => {
                          e.preventDefault();
                          handleDpadPress('DOWN');
                        }}
                        className="w-12 h-12 flex items-center justify-center rounded-xl bg-zinc-800/80 border border-zinc-700/60 active:bg-lime-500/30 active:border-lime-500 text-zinc-300 active:text-lime-400 font-extrabold shadow-lg select-none cursor-pointer text-sm"
                        id="dpad-down"
                      >
                        ▼
                      </button>

                      {/* Empty cell */}
                      <div></div>
                    </div>
                  </div>
                )}

                {/* Mobile movement touch arrows overlays (Only active during Gameplay) */}
                <div className="mt-4 flex justify-between items-center gap-2">
                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    <span className="text-zinc-400 font-bold font-mono">ESC</span> Pause/Exit • 
                    <span className="text-zinc-400 font-bold font-mono"> SPACE</span> Pause
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        sound.playKey();
                        setIsPaused((p) => !p);
                      }}
                      className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 rounded-lg text-xs font-bold cursor-pointer transition-all"
                    >
                      {isPaused ? 'RESUME' : 'PAUSE'}
                    </button>
                    <button
                      onClick={() => {
                        if (confirm('Restart current match? Current score will be reset.')) {
                          handleStartGame(gameMode, difficulty);
                        }
                      }}
                      className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 rounded-lg text-xs font-bold cursor-pointer transition-all"
                    >
                      RESTART
                    </button>
                  </div>
                </div>

              </div>
            )}

            {/* E. HIGH SCORES TABLE */}
            {activeScreen === 'HIGH_SCORES' && (
              <div className="flex-1 flex flex-col justify-between py-4">
                <div className="text-center">
                  <Trophy className="w-10 h-10 text-yellow-500 mx-auto mb-2 animate-bounce" />
                  <h2 className="text-2xl font-extrabold uppercase bg-gradient-to-r from-yellow-400 to-amber-400 bg-clip-text text-transparent">
                    TOP LEADERBOARD
                  </h2>
                  <p className="text-zinc-500 text-xs uppercase tracking-wider font-semibold">Your best historical attempts</p>
                </div>

                {/* Leaderboard data list */}
                <div className="flex-1 flex flex-col justify-center py-6 max-w-md mx-auto w-full">
                  {highScores.length === 0 ? (
                    <div className="text-center p-6 bg-zinc-800/20 border border-zinc-800 border-dashed rounded-xl text-zinc-500 text-xs">
                      No high scores recorded yet! Start playing to claim a spot.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {highScores.map((scoreItem, idx) => (
                        <div
                          key={idx}
                          className={`p-3 rounded-xl border flex items-center justify-between transition-all ${
                            idx === 0
                              ? 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400 shadow shadow-yellow-500/5 font-extrabold'
                              : 'bg-zinc-800/30 border-zinc-700/50 text-zinc-300'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-zinc-500 font-bold font-mono">#{idx + 1}</span>
                            <div>
                              <div className="text-sm font-extrabold">{scoreItem.score} PTS</div>
                              <div className="text-[10px] text-zinc-500">
                                Mode: {scoreItem.mode} • Diff: {scoreItem.difficulty}
                              </div>
                            </div>
                          </div>
                          <span className="text-xs text-zinc-500 font-mono">{scoreItem.date}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="max-w-md mx-auto w-full flex gap-3">
                  <button
                    onClick={() => {
                      sound.playKey();
                      setActiveScreen('MENU');
                    }}
                    className="flex-1 py-2.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-xl text-sm font-bold text-zinc-300 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" /> BACK TO MENU
                  </button>
                  <button
                    onClick={() => {
                      sound.playKey();
                      handleStartGame(gameMode, difficulty);
                    }}
                    className="flex-1 py-2.5 bg-lime-500 text-zinc-950 hover:bg-lime-400 rounded-xl text-sm font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    PLAY AGAIN 🚀
                  </button>
                </div>
              </div>
            )}

            {/* F. STATISTICS DASHBOARD */}
            {activeScreen === 'STATS' && (
              <div className="flex-1 flex flex-col justify-between py-4 max-w-xl mx-auto w-full relative z-10">
                <div className="text-center mb-4">
                  <div className="inline-block px-3 py-1 bg-cyan-500/10 border border-cyan-500/20 rounded-full text-[9px] text-cyan-400 font-bold tracking-widest uppercase mb-1">
                    📊 MATCH LOG TELEMETRY
                  </div>
                  <h2 className="text-2xl font-extrabold uppercase text-cyan-400">HISTORIC STATISTICS</h2>
                  <p className="text-zinc-500 text-xs">Tracking cumulative lifetime gameplay milestones and arcade records</p>
                </div>

                <div className="flex-1 overflow-y-auto space-y-4 max-h-[380px] pr-1">
                  
                  {/* Grid 1: Basic Telemetry */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="p-3 bg-zinc-900/60 border border-zinc-800 rounded-xl text-center group hover:border-cyan-500/40 transition-all">
                      <div className="text-[10px] text-zinc-500 uppercase font-bold">Games Played</div>
                      <div className="text-xl font-extrabold text-cyan-400 mt-1 font-mono tracking-tight animate-[pulse_2s_infinite]">
                        {stats.totalGamesPlayed}
                      </div>
                    </div>
                    <div className="p-3 bg-zinc-900/60 border border-zinc-800 rounded-xl text-center group hover:border-yellow-500/40 transition-all">
                      <div className="text-[10px] text-zinc-500 uppercase font-bold">Highest Score</div>
                      <div className="text-xl font-extrabold text-yellow-400 mt-1 font-mono tracking-tight">
                        {stats.highestScore}
                      </div>
                    </div>
                    <div className="p-3 bg-zinc-900/60 border border-zinc-800 rounded-xl text-center group hover:border-indigo-500/40 transition-all">
                      <div className="text-[10px] text-zinc-500 uppercase font-bold">Average Score</div>
                      <div className="text-xl font-extrabold text-indigo-400 mt-1 font-mono tracking-tight">
                        {stats.averageScore}
                      </div>
                    </div>
                    <div className="p-3 bg-zinc-900/60 border border-zinc-800 rounded-xl text-center group hover:border-rose-500/40 transition-all">
                      <div className="text-[10px] text-zinc-500 uppercase font-bold">Max Level Classic</div>
                      <div className="text-xl font-extrabold text-rose-400 mt-1 font-mono tracking-tight">
                        {stats.highestLevelReached}
                      </div>
                    </div>
                  </div>

                  {/* Cumulative Score Progress block */}
                  <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl space-y-2">
                    <div className="flex justify-between items-center text-[10px] text-zinc-400 font-bold uppercase">
                      <span>Total Accumulated Score:</span>
                      <span className="text-emerald-400 font-mono text-xs">{stats.totalScoreAccumulated} pts</span>
                    </div>
                    <div className="w-full bg-zinc-950 h-2 rounded-full overflow-hidden border border-zinc-800 p-[1px]">
                      <div 
                        className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-1000" 
                        style={{ width: `${Math.min(100, (stats.totalScoreAccumulated / 100000) * 100)}%` }}
                      ></div>
                    </div>
                    <div className="flex justify-between text-[9px] text-zinc-500 font-mono">
                      <span>0</span>
                      <span>Level 1 Milestone: 100,000 pts</span>
                    </div>
                  </div>

                  {/* Eat Counter Meters */}
                  <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl space-y-3">
                    <h3 className="font-extrabold text-[11px] text-zinc-300 uppercase tracking-wider">Foods Dispatched</h3>
                    
                    <div className="space-y-2.5">
                      {/* Normal Apple Progress */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] text-zinc-400">
                          <span>Standard Red Apples:</span>
                          <span className="text-zinc-200 font-bold font-mono">{stats.totalFoodsEaten} eaten</span>
                        </div>
                        <div className="w-full bg-zinc-950 h-1.5 rounded-full overflow-hidden p-[1px] border border-zinc-805">
                          <div 
                            className="bg-red-500 h-full rounded-full transition-all duration-1000" 
                            style={{ width: `${Math.min(100, (stats.totalFoodsEaten / 1000) * 100)}%` }}
                          ></div>
                        </div>
                      </div>

                      {/* Bonus Star Progress */}
                      <div className="space-y-1 border-t border-zinc-800/40 pt-2">
                        <div className="flex justify-between text-[10px] text-zinc-400">
                          <span>Glowing Bonus Stars:</span>
                          <span className="text-lime-400 font-bold font-mono">{stats.totalBonusFoodsEaten} collected</span>
                        </div>
                        <div className="w-full bg-zinc-950 h-1.5 rounded-full overflow-hidden p-[1px] border border-zinc-805">
                          <div 
                            className="bg-lime-400 h-full rounded-full transition-all duration-1000" 
                            style={{ width: `${Math.min(100, (stats.totalBonusFoodsEaten / 100) * 100)}%` }}
                          ></div>
                        </div>
                      </div>

                      {/* Boss Food Progress */}
                      <div className="space-y-1 border-t border-zinc-800/40 pt-2">
                        <div className="flex justify-between text-[10px] text-zinc-400">
                          <span>Boss Eggs Destroyed:</span>
                          <span className="text-amber-400 font-bold font-mono">{stats.totalBossFoodsEaten} cleared</span>
                        </div>
                        <div className="w-full bg-zinc-950 h-1.5 rounded-full overflow-hidden p-[1px] border border-zinc-805">
                          <div 
                            className="bg-amber-400 h-full rounded-full transition-all duration-1000" 
                            style={{ width: `${Math.min(100, (stats.totalBossFoodsEaten / 25) * 100)}%` }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  </div>

                </div>

                <button
                  onClick={() => {
                    sound.playKey();
                    setActiveScreen('MENU');
                  }}
                  className="py-2.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-xl text-xs font-bold text-zinc-300 flex items-center justify-center gap-1 cursor-pointer mt-4"
                >
                  <ArrowLeft className="w-4 h-4" /> BACK TO MENU
                </button>
              </div>
            )}

            {/* G. ACHIEVEMENTS CHECKLIST */}
            {activeScreen === 'ACHIEVEMENTS' && (
              <div className="flex-1 flex flex-col justify-between py-4 max-w-xl mx-auto w-full relative z-10">
                <div className="text-center mb-4">
                  <div className="inline-block px-3 py-1 bg-yellow-500/10 border border-yellow-500/20 rounded-full text-[9px] text-yellow-500 font-bold tracking-widest uppercase mb-1 animate-pulse">
                    🏆 CONSOLE CHAMPION BADGES
                  </div>
                  <h2 className="text-2xl font-extrabold uppercase text-yellow-500 tracking-wider">GAME ACHIEVEMENTS</h2>
                  <p className="text-zinc-500 text-xs mt-1">Unlock historic badges by playing game missions and modes</p>
                </div>

                {/* Achievements scrollable list wrapper */}
                <div className="flex-1 overflow-y-auto max-h-[350px] pr-1 py-2 my-auto scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-zinc-950">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {achievements.map((ach) => (
                      <div
                        key={ach.id}
                        className={`p-3.5 rounded-2xl border flex items-start gap-3 transition-all duration-300 ${
                          ach.unlocked
                            ? 'bg-gradient-to-br from-lime-950/10 to-zinc-900/50 border-lime-500/35 shadow-md shadow-lime-950/10 hover:border-lime-400'
                            : 'bg-zinc-950/40 border-zinc-900 text-zinc-600 opacity-60'
                        }`}
                      >
                        <div className={`p-2.5 rounded-xl border shrink-0 transition-colors ${
                          ach.unlocked
                            ? 'bg-lime-500/15 border-lime-500/25 text-lime-400'
                            : 'bg-zinc-900 border-zinc-850 text-zinc-600'
                        }`}>
                          {ach.unlocked ? <Check className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
                        </div>
                        <div>
                          <div className={`text-xs font-extrabold uppercase tracking-wide transition-colors ${ach.unlocked ? 'text-zinc-100' : 'text-zinc-500'}`}>
                            {ach.title}
                          </div>
                          <div className="text-[10px] text-zinc-500 mt-1 leading-normal">{ach.description}</div>
                          {ach.unlocked && ach.unlockedAt && (
                            <div className="text-[9px] text-lime-500/80 font-mono mt-1.5 flex items-center gap-1">
                              <span>✓</span> Unlocked: {ach.unlockedAt}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => {
                    sound.playKey();
                    setActiveScreen('MENU');
                  }}
                  className="py-2.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-xl text-xs font-bold text-zinc-300 flex items-center justify-center gap-1 cursor-pointer mt-4"
                >
                  <ArrowLeft className="w-4 h-4" /> BACK TO MENU
                </button>
              </div>
            )}

            {/* H. SETTINGS SCREEN */}
            {activeScreen === 'SETTINGS' && (
              <div className="flex-1 flex flex-col justify-between py-4 max-w-xl mx-auto w-full relative z-10">
                <div className="text-center mb-4">
                  <div className="inline-block px-3 py-1 bg-indigo-500/10 border border-indigo-500/20 rounded-full text-[9px] text-indigo-400 font-bold tracking-widest uppercase mb-1">
                    🕹️ SYSTEM BIOS PANEL
                  </div>
                  <h2 className="text-2xl font-extrabold uppercase text-indigo-400">CONSOLE CONFIGURATION</h2>
                  <p className="text-zinc-500 text-xs">Fine-tune emulator mechanics, dynamic theme modules, and tactile response</p>
                </div>

                <div className="flex-1 overflow-y-auto pr-1 space-y-4 text-xs scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-zinc-950 max-h-[380px]">
                  
                  {/* Section A: Audio Controllers */}
                  <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl space-y-3.5">
                    <h3 className="font-extrabold uppercase text-zinc-300 tracking-wider flex items-center gap-2">
                      <Volume2 className="w-4 h-4 text-indigo-400" /> Retro Audio Mixer
                    </h3>
                    
                    {/* Sound Volume Slider */}
                    <div className="space-y-1">
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="text-zinc-400 font-semibold">Sound Effects Volume:</span>
                        <span className="text-indigo-400 font-extrabold font-mono">{soundVolume}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={soundVolume}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setSoundVolume(val);
                          localStorage.setItem('snake_xenzia_sound_volume', String(val));
                          sound.playKey(); // Play subtle feedback beep
                        }}
                        className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                      />
                    </div>

                    {/* Music Volume Slider */}
                    <div className="space-y-1">
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="text-zinc-400 font-semibold">Background Music Volume:</span>
                        <span className="text-indigo-400 font-extrabold font-mono">{musicVolume}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={musicVolume}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setMusicVolume(val);
                          localStorage.setItem('snake_xenzia_music_volume', String(val));
                        }}
                        className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                      />
                    </div>
                  </div>

                  {/* Section B: Dynamic Theme Module Selection */}
                  <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl space-y-3">
                    <h3 className="font-extrabold uppercase text-zinc-300 tracking-wider flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-emerald-400" /> Display Theme Matrix
                    </h3>
                    <p className="text-[10px] text-zinc-500">Select an ambient monochrome retro display tint module:</p>
                    
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      {[
                        { id: 'CLASSIC_GREEN', name: 'Nokia Green', desc: 'Monochrome matrix', color: 'border-lime-500/30 text-lime-400 bg-lime-950/10' },
                        { id: 'AMBER_WARM', name: 'Warm Amber', desc: 'Vintage CRT look', color: 'border-amber-500/30 text-amber-400 bg-amber-950/10' },
                        { id: 'COSMIC_BLUE', name: 'Cosmic Blue', desc: 'Space-age glow', color: 'border-cyan-500/30 text-cyan-400 bg-cyan-950/10' },
                        { id: 'CYBER_PUNK', name: 'Cyberpunk', desc: 'Neon synthwave', color: 'border-fuchsia-500/30 text-fuchsia-400 bg-fuchsia-950/10' }
                      ].map((t) => (
                        <button
                          key={t.id}
                          onClick={() => {
                            sound.playKey();
                            setTheme(t.id as any);
                            localStorage.setItem('snake_xenzia_theme', t.id);
                          }}
                          className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                            theme === t.id
                              ? 'border-indigo-400 bg-indigo-950/30 text-indigo-200 shadow-[0_0_10px_rgba(129,140,248,0.2)] font-extrabold'
                              : 'border-zinc-800/80 bg-zinc-950/40 text-zinc-400 hover:border-zinc-700'
                          }`}
                        >
                          <div className="text-[11px] uppercase font-bold">{t.name}</div>
                          <div className="text-[9px] text-zinc-500 mt-0.5">{t.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Section C: Graphics & Telemetry Display */}
                  <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl space-y-3">
                    <h3 className="font-extrabold uppercase text-zinc-300 tracking-wider flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-amber-400" /> Display &amp; Graphics
                    </h3>
                    
                    <div className="space-y-2.5 pt-1">
                      {/* Fullscreen Toggle */}
                      <div className="flex justify-between items-center text-zinc-400">
                        <div>
                          <span className="font-semibold block">Full Cabinet View:</span>
                          <span className="text-[9px] text-zinc-500">Fit cabinet emulator to active monitor view</span>
                        </div>
                        <button
                          onClick={handleToggleFullscreen}
                          className={`px-3 py-1 font-extrabold uppercase rounded border text-[10px] transition-all cursor-pointer ${
                            isFullscreen
                              ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                              : 'bg-zinc-950 border-zinc-800 text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          {isFullscreen ? 'ACTIVE' : 'TOGGLE'}
                        </button>
                      </div>

                      {/* Show FPS Toggle */}
                      <div className="flex justify-between items-center text-zinc-400 border-t border-zinc-800/50 pt-2.5">
                        <div>
                          <span className="font-semibold block">Live Diagnostics (FPS):</span>
                          <span className="text-[9px] text-zinc-500">Display real-time performance telemetry</span>
                        </div>
                        <button
                          onClick={() => {
                            sound.playKey();
                            const nextVal = !showFps;
                            setShowFps(nextVal);
                            localStorage.setItem('snake_xenzia_show_fps', String(nextVal));
                          }}
                          className={`px-3 py-1 font-extrabold uppercase rounded border text-[10px] transition-all cursor-pointer ${
                            showFps
                              ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                              : 'bg-zinc-950 border-zinc-800 text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          {showFps ? 'SHOWING' : 'MUTED'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Section D: Input & Controls Sensitivity */}
                  <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl space-y-3.5">
                    <h3 className="font-extrabold uppercase text-zinc-300 tracking-wider flex items-center gap-2">
                      <Gamepad2 className="w-4 h-4 text-cyan-400" /> Touch Controls &amp; Gestures
                    </h3>

                    {/* Swipe Sensitivity Slider */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-400 font-semibold">Swipe Detection Sensitivity:</span>
                        <span className="text-cyan-400 font-extrabold font-mono">{swipeSensitivity}px</span>
                      </div>
                      <input
                        type="range"
                        min="15"
                        max="65"
                        step="5"
                        value={swipeSensitivity}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setSwipeSensitivity(val);
                          localStorage.setItem('snake_xenzia_swipe_sensitivity', String(val));
                        }}
                        className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                      />
                      <p className="text-[9px] text-zinc-500 leading-normal italic">
                        Lower detects tighter sweeps instantly. Higher prevents unintended turns.
                      </p>
                    </div>

                    {/* D-Pad Preference */}
                    <div className="space-y-2 pt-2 border-t border-zinc-800/50">
                      <div className="flex justify-between items-center text-zinc-400">
                        <span className="font-semibold block">Virtual Buttons layout:</span>
                        <span className="text-[9px] text-zinc-500 bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800/60 uppercase font-mono">
                          {isTouchDevice ? 'Mobile Touch' : 'PC Keyboard'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['AUTO', 'SHOW', 'HIDE'] as ('AUTO' | 'SHOW' | 'HIDE')[]).map((pref) => (
                          <button
                            key={pref}
                            onClick={() => {
                              sound.playKey();
                              setDpadPreference(pref);
                              localStorage.setItem('snake_xenzia_dpad_pref', pref);
                            }}
                            className={`py-1.5 text-[10px] font-extrabold rounded border transition-all cursor-pointer ${
                              dpadPreference === pref
                                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                                : 'bg-zinc-950 border-zinc-800 text-zinc-500 hover:text-zinc-300'
                            }`}
                          >
                            {pref === 'AUTO' ? 'AUTO' : pref}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Section E: Ghost Mode Strategy */}
                  <div className="p-4 bg-purple-950/15 border border-purple-900/40 rounded-xl space-y-2.5">
                    <h3 className="font-extrabold uppercase text-purple-300 tracking-wider flex items-center gap-2">
                      <span>👻</span> Ghost Mode Strategy
                    </h3>
                    <p className="text-[10px] text-purple-300/80 leading-normal">
                      Toggle whether the snake can pass through its own tail segments for <span className="text-purple-300 font-bold">5s</span> after consuming power-ups (Endless and Survival modes only).
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-zinc-400 font-semibold">Ghost Mode State:</span>
                      <button
                        onClick={() => {
                          sound.playKey();
                          const nextVal = !isGhostModeEnabled;
                          setIsGhostModeEnabled(nextVal);
                          localStorage.setItem('snake_xenzia_ghost_mode', String(nextVal));
                        }}
                        className={`px-3 py-1 font-bold uppercase rounded border text-[10px] transition-all cursor-pointer ${
                          isGhostModeEnabled
                            ? 'bg-purple-500/30 border-purple-400 text-purple-200'
                            : 'bg-zinc-900 border-zinc-800 text-zinc-500 hover:text-zinc-300'
                        }`}
                      >
                        {isGhostModeEnabled ? 'ACTIVE (ON)' : 'MUTED (OFF)'}
                      </button>
                    </div>
                  </div>

                  {/* Section F: Tactile Vibrations */}
                  <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl space-y-3">
                    <h3 className="font-extrabold uppercase text-zinc-300 tracking-wider flex items-center gap-2">
                      <Activity className="w-4 h-4 text-rose-400" /> Tactile Feedbacks (Rumble)
                    </h3>
                    
                    <div className="space-y-2.5 pt-1">
                      {/* Vibrate Food */}
                      <div className="flex justify-between items-center text-zinc-400">
                        <span className="font-semibold">Vibrate on Food Eaten:</span>
                        <button
                          onClick={() => {
                            sound.playKey();
                            const nextVal = !vibrateOnFood;
                            setVibrateOnFood(nextVal);
                            localStorage.setItem('snake_xenzia_vibrate_food', String(nextVal));
                            if (nextVal) triggerVibrate(50);
                          }}
                          className={`px-2.5 py-1 font-extrabold uppercase rounded border text-[10px] transition-all cursor-pointer ${
                            vibrateOnFood
                              ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                              : 'bg-zinc-950 border-zinc-850 text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          {vibrateOnFood ? 'ON' : 'OFF'}
                        </button>
                      </div>

                      {/* Vibrate Bonus */}
                      <div className="flex justify-between items-center text-zinc-400 border-t border-zinc-800/40 pt-2.5">
                        <span className="font-semibold">Vibrate on Bonus/Power-ups:</span>
                        <button
                          onClick={() => {
                            sound.playKey();
                            const nextVal = !vibrateOnBonus;
                            setVibrateOnBonus(nextVal);
                            localStorage.setItem('snake_xenzia_vibrate_bonus', String(nextVal));
                            if (nextVal) triggerVibrate([60, 40, 60]);
                          }}
                          className={`px-2.5 py-1 font-extrabold uppercase rounded border text-[10px] transition-all cursor-pointer ${
                            vibrateOnBonus
                              ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                              : 'bg-zinc-950 border-zinc-850 text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          {vibrateOnBonus ? 'ON' : 'OFF'}
                        </button>
                      </div>

                      {/* Vibrate GameOver */}
                      <div className="flex justify-between items-center text-zinc-400 border-t border-zinc-800/40 pt-2.5">
                        <span className="font-semibold">Vibrate on Crash Collision:</span>
                        <button
                          onClick={() => {
                            sound.playKey();
                            const nextVal = !vibrateOnGameOver;
                            setVibrateOnGameOver(nextVal);
                            localStorage.setItem('snake_xenzia_vibrate_gameover', String(nextVal));
                            if (nextVal) triggerVibrate([150, 100, 150]);
                          }}
                          className={`px-2.5 py-1 font-extrabold uppercase rounded border text-[10px] transition-all cursor-pointer ${
                            vibrateOnGameOver
                              ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                              : 'bg-zinc-950 border-zinc-850 text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          {vibrateOnGameOver ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    </div>
                  </div>

                </div>

                <button
                  onClick={() => {
                    sound.playKey();
                    setActiveScreen('MENU');
                  }}
                  className="py-2.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-xl text-xs font-bold text-zinc-300 flex items-center justify-center gap-1 cursor-pointer mt-4"
                >
                  <ArrowLeft className="w-4 h-4" /> BACK TO MENU
                </button>
              </div>
            )}

            {/* I. ABOUT / HISTORIC RETRO SCREEN */}
            {activeScreen === 'ABOUT' && (
              <div className="flex-1 flex flex-col justify-between py-4 max-w-xl mx-auto w-full">
                <div className="text-center">
                  <HelpCircle className="w-8 h-8 text-lime-400 mx-auto mb-1" />
                  <h2 className="text-2xl font-extrabold uppercase text-lime-400">ABOUT SNAKE XENZIA</h2>
                  <p className="text-zinc-500 text-xs">A tribute to the iconic Nokia 1100 mobile game</p>
                </div>

                <div className="text-xs text-zinc-400 leading-relaxed py-6 flex flex-col gap-3 my-auto">
                  <p>
                    <span className="text-zinc-200 font-bold">Snake Xenzia</span> is a legendary monochrome pixel game first integrated into Nokia handset devices in the early 2000s, mesmerizing hundreds of millions of players globally.
                  </p>
                  <p>
                    This tribute translates the nostalgic, square-wave block-art feeling of early mobile devices into a modern, responsive browser environment.
                  </p>
                  <p>
                    We expanded the core system with multiple advanced game models:
                  </p>
                  <ul className="list-disc list-inside text-[11px] text-zinc-500 space-y-1 ml-2">
                    <li><span className="text-zinc-300 font-semibold">Endless</span> — wrap-around boundaries, infinite speed scalability</li>
                    <li><span className="text-zinc-300 font-semibold">Time Attack</span> — score points quickly before timer runs out</li>
                    <li><span className="text-zinc-300 font-semibold">Survival</span> — obstacles spawning dynamically, rapid scaling</li>
                    <li><span className="text-zinc-300 font-semibold">Boss Battle</span> — golden apple boss appearing every 25 foods eaten!</li>
                    <li><span className="text-zinc-300 font-semibold">Power-Ups</span> — Shield protections, Slow motion, and Double scoring stars!</li>
                  </ul>
                </div>

                <button
                  onClick={() => {
                    sound.playKey();
                    setActiveScreen('MENU');
                  }}
                  className="py-2.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-xl text-sm font-bold text-zinc-300 flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" /> BACK TO MENU
                </button>
              </div>
            )}

          </div>

          {/* Quick Keyboard input guide panel under Board */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 flex items-center justify-between text-xs text-zinc-500">
            <div className="flex items-center gap-1">
              <span className="px-1.5 py-0.5 bg-zinc-800 border border-zinc-700 text-zinc-300 rounded font-bold font-mono">W A S D</span> /
              <span className="px-1.5 py-0.5 bg-zinc-800 border border-zinc-700 text-zinc-300 rounded font-bold font-mono">▲ ▼ ◄ ►</span> 
              <span className="ml-1.5">Navigate Snake / Selection</span>
            </div>
            <div>
              <span className="px-1.5 py-0.5 bg-zinc-800 border border-zinc-700 text-zinc-300 rounded font-bold font-mono">SPACE / Enter</span> Select / Pause
            </div>
          </div>

        </div>

        {/* 3. RIGHT COLUMN: LIVE STATISTICS, POWER-UPS & ACHIEVEMENTS PANEL */}
        {activeScreen !== 'GAME' && (
          <div className="flex flex-col gap-6">
            
            {/* Section A: Live Match Multiplier & Power-Ups (Active only inside Game Screen) */}
            {activeScreen === 'GAME' && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 shadow-lg">
              <h3 className="text-xs text-zinc-400 font-extrabold tracking-widest uppercase mb-4 flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-amber-500" /> ACTIVE MULTIPLIERS
              </h3>

              <div className="flex flex-col gap-3">
                <div className="flex justify-between items-center bg-zinc-950 p-2.5 rounded-xl border border-zinc-800">
                  <span className="text-xs text-zinc-400 font-bold">GAME MULTIPLIER:</span>
                  <span className="text-sm font-extrabold text-lime-400 font-mono">
                    {getScoreMultiplier().toFixed(1)}x
                  </span>
                </div>

                {/* Render active powerups progress bars */}
                <div className="flex flex-col gap-2.5 mt-2">
                  <div className="text-[10px] text-zinc-500 uppercase font-semibold">Active Power-Ups:</div>
                  
                  {activePowerUps.length === 0 ? (
                    <div className="text-center py-4 bg-zinc-950/40 border border-dashed border-zinc-800 rounded-xl text-zinc-500 text-xs">
                      No power-ups currently active.
                    </div>
                  ) : (
                    activePowerUps.map((p) => {
                      const pct = Math.max(0, (p.timeLeftMs / p.durationMs) * 100);
                      let labelColor = 'text-amber-400';
                      let barBg = 'bg-amber-500';
                      if (p.type === 'SLOW_MOTION') { labelColor = 'text-cyan-400'; barBg = 'bg-cyan-500'; }
                      if (p.type === 'DOUBLE_SCORE') { labelColor = 'text-indigo-400'; barBg = 'bg-indigo-500'; }
                      if (p.type === 'SHIELD') { labelColor = 'text-emerald-400'; barBg = 'bg-emerald-500'; }

                      return (
                        <div key={p.type} className="flex flex-col gap-1">
                          <div className="flex justify-between items-center text-[10px] font-extrabold">
                            <span className={`${labelColor}`}>{p.type.replace('_', ' ')}</span>
                            <span className="text-zinc-400 font-mono">{Math.ceil(p.timeLeftMs / 1000)}s</span>
                          </div>
                          <div className="w-full h-1.5 bg-zinc-950 rounded-full overflow-hidden border border-zinc-800">
                            <div
                              className={`h-full ${barBg} transition-all duration-300`}
                              style={{ width: `${pct}%` }}
                            ></div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Section B: Leaderboard Quick Stats */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 shadow-lg flex-1 flex flex-col justify-between">
            <div>
              <h3 className="text-xs text-zinc-400 font-extrabold tracking-widest uppercase mb-4 flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-yellow-500" /> HISTORIC BENCHMARKS
              </h3>

              <div className="flex flex-col gap-2 bg-zinc-950/50 rounded-xl border border-zinc-800/60 p-3 mb-4">
                <div className="flex justify-between text-xs py-1">
                  <span className="text-zinc-500">All-Time Best:</span>
                  <span className="text-zinc-200 font-extrabold font-mono">{stats.highestScore} PTS</span>
                </div>
                <div className="flex justify-between text-xs py-1 border-t border-zinc-800/40">
                  <span className="text-zinc-500">Games Played:</span>
                  <span className="text-zinc-300 font-bold">{stats.totalGamesPlayed}</span>
                </div>
                <div className="flex justify-between text-xs py-1 border-t border-zinc-800/40">
                  <span className="text-zinc-500">Average Score:</span>
                  <span className="text-zinc-300 font-bold font-mono">{stats.averageScore}</span>
                </div>
                <div className="flex justify-between text-xs py-1 border-t border-zinc-800/40">
                  <span className="text-zinc-500">Total Normal Eaten:</span>
                  <span className="text-zinc-300 font-bold">{stats.totalFoodsEaten}</span>
                </div>
                <div className="flex justify-between text-xs py-1 border-t border-zinc-800/40">
                  <span className="text-zinc-500">Total Bonus Eaten:</span>
                  <span className="text-zinc-300 font-bold">{stats.totalBonusFoodsEaten}</span>
                </div>
                <div className="flex justify-between text-xs py-1 border-t border-zinc-800/40">
                  <span className="text-zinc-500">Bosses Defeated:</span>
                  <span className="text-zinc-300 font-bold text-amber-500">{stats.totalBossFoodsEaten}</span>
                </div>
              </div>
            </div>

            <div className="border-t border-zinc-800 pt-4">
              <div className="flex justify-between items-center text-[10px] text-zinc-500 uppercase font-semibold mb-2">
                <span>Recent Badges</span>
                <button
                  onClick={() => {
                    sound.playKey();
                    setActiveScreen('ACHIEVEMENTS');
                  }}
                  className="text-lime-500 hover:underline cursor-pointer"
                >
                  View All
                </button>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {achievements.slice(0, 5).map((ach) => (
                  <div
                    key={ach.id}
                    title={`${ach.title}: ${ach.description}`}
                    className={`aspect-square rounded-lg border flex items-center justify-center transition-all cursor-help ${
                      ach.unlocked
                        ? 'bg-lime-950/20 border-lime-500/30 text-lime-400'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-700'
                    }`}
                  >
                    🏆
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* Section C: Controls Guide with visual keyboard buttons */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 shadow-lg">
            <h3 className="text-xs text-zinc-400 font-extrabold tracking-widest uppercase mb-4 flex items-center gap-1.5">
              <Gamepad2 className="w-4 h-4 text-lime-400" /> HOW TO PLAY
            </h3>
            <div className="space-y-3.5">
              {/* Desktop Controls */}
              <div className="space-y-2">
                <div className="text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider">🖥️ DESKTOP CONTROLS</div>
                <div className="flex items-start gap-2.5">
                  <div className="flex flex-col gap-1 shrink-0">
                    <span className="px-1.5 py-0.5 bg-zinc-950 border border-zinc-800 text-zinc-400 rounded font-bold font-mono text-[10px]">▲▼◀▶</span>
                    <span className="px-1.5 py-0.5 bg-zinc-950 border border-zinc-800 text-zinc-400 rounded font-bold font-mono text-[10px] text-center">WASD</span>
                  </div>
                  <div className="text-[11px] text-zinc-500 leading-normal">
                    Press arrows or WASD keys to change direction instantly.
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="px-1.5 py-0.5 bg-zinc-950 border border-zinc-800 text-zinc-400 rounded font-bold font-mono text-[10px] shrink-0">SPACE</span>
                  <div className="text-[11px] text-zinc-500 leading-normal">
                    Press Space to instantly Pause or Resume.
                  </div>
                </div>
              </div>

              {/* Mobile Controls */}
              <div className="space-y-2 border-t border-zinc-800/60 pt-3">
                <div className="text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider">📱 MOBILE CONTROLS</div>
                <div className="flex items-start gap-2.5">
                  <span className="text-base shrink-0">👆</span>
                  <div className="text-[11px] text-zinc-500 leading-normal">
                    <span className="text-zinc-400 font-semibold">Swipe Gestures:</span> Swipe anywhere on the game screen to turn.
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="text-base shrink-0">🎮</span>
                  <div className="text-[11px] text-zinc-500 leading-normal">
                    <span className="text-zinc-400 font-semibold">Virtual D-Pad:</span> Tap Up/Down/Left/Right arrow keys beneath the board.
                  </div>
                </div>
              </div>

              {/* Ghost Mode Rules */}
              <div className="space-y-2 border-t border-zinc-800/60 pt-3">
                <div className="text-[10px] text-purple-400 font-extrabold uppercase tracking-wider flex items-center gap-1">
                  <span>👻</span> GHOST MODE RULE
                </div>
                <div className="text-[11px] text-zinc-500 leading-relaxed">
                  Consume any glowing active power-up to get <span className="text-purple-400 font-bold">5 seconds</span> where you can pass through your own tail segments safely (Endless/Survival modes). Turn on/off in <span className="text-zinc-400 font-semibold">Settings</span>.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      </main>

      {/* 4. COHESIVE FOOTER STATEMENT */}
      <footer className="border-t border-zinc-900 bg-zinc-950 px-6 py-4 flex items-center justify-between text-xs text-zinc-600">
        <div>
          © 2026 Snake Xenzia Retro Console • All rights reserved.
        </div>
        <div className="flex items-center gap-1 text-zinc-500">
          Made with <Heart className="w-3 h-3 text-rose-500 fill-rose-500 animate-pulse" /> for Nokia Snake Lovers
        </div>
      </footer>

    </div>
  );
}
