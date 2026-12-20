'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

const GRID = 20;
const CELL_SIZE = 22;
const BASE_INTERVAL = 160; // ms per tick at start
const MIN_INTERVAL = 60;   // fastest possible tick

type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
type GameState = 'IDLE' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

interface Position {
  x: number;
  y: number;
}

const OPPOSITE: Record<Direction, Direction> = {
  UP: 'DOWN',
  DOWN: 'UP',
  LEFT: 'RIGHT',
  RIGHT: 'LEFT',
};

function randomFood(snake: Position[]): Position {
  const occupied = new Set(snake.map((s) => `${s.x},${s.y}`));
  const free: Position[] = [];
  for (let x = 0; x < GRID; x++) {
    for (let y = 0; y < GRID; y++) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  return free[Math.floor(Math.random() * free.length)];
}

function getInterval(score: number): number {
  return Math.max(MIN_INTERVAL, BASE_INTERVAL - score * 5);
}

export default function SnakeGame() {
  const [snake, setSnake] = useState<Position[]>([
    { x: 10, y: 10 },
    { x: 9, y: 10 },
    { x: 8, y: 10 },
  ]);
  const [food, setFood] = useState<Position>({ x: 15, y: 10 });
  const [dir, setDir] = useState<Direction>('RIGHT');
  const [gameState, setGameState] = useState<GameState>('IDLE');
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);

  const dirRef = useRef(dir);
  dirRef.current = dir;

  const nextDirRef = useRef<Direction | null>(null);

  // Load best score
  useEffect(() => {
    try {
      const saved = localStorage.getItem('snake-best');
      if (saved) setBestScore(parseInt(saved, 10));
    } catch {}
  }, []);

  // Save best score on game over
  useEffect(() => {
    if (gameState === 'GAME_OVER' && score > bestScore) {
      setBestScore(score);
      try {
        localStorage.setItem('snake-best', String(score));
      } catch {}
    }
  }, [gameState, score, bestScore]);

  const resetGame = useCallback(() => {
    const initSnake: Position[] = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    setSnake(initSnake);
    setFood(randomFood(initSnake));
    setDir('RIGHT');
    dirRef.current = 'RIGHT';
    nextDirRef.current = null;
    setScore(0);
    setGameState('PLAYING');
  }, []);

  const togglePause = useCallback(() => {
    setGameState((prev) => {
      if (prev === 'PLAYING') return 'PAUSED';
      if (prev === 'PAUSED') return 'PLAYING';
      return prev;
    });
  }, []);

  const changeDir = useCallback(
    (newDir: Direction) => {
      if (gameState !== 'PLAYING') return;
      const current = dirRef.current;
      // Prevent 180-degree turns
      if (OPPOSITE[newDir] === current) return;
      nextDirRef.current = newDir;
    },
    [gameState],
  );

  // Keyboard input
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const key = e.key;
      if (
        key === 'ArrowUp' ||
        key === 'ArrowDown' ||
        key === 'ArrowLeft' ||
        key === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      if (key === ' ' || key === 'Escape') {
        e.preventDefault();
        if (gameState === 'IDLE' || gameState === 'GAME_OVER') {
          resetGame();
        } else {
          togglePause();
        }
        return;
      }

      if (key === 'Enter' && (gameState === 'IDLE' || gameState === 'GAME_OVER')) {
        resetGame();
        return;
      }

      let target: Direction | null = null;
      switch (key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          target = 'UP';
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          target = 'DOWN';
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          target = 'LEFT';
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          target = 'RIGHT';
          break;
      }
      if (target) changeDir(target);
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [gameState, changeDir, resetGame, togglePause]);

  // Game loop
  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    const interval = setInterval(() => {
      setSnake((prevSnake) => {
        // Apply queued direction
        if (nextDirRef.current) {
          dirRef.current = nextDirRef.current;
          nextDirRef.current = null;
          setDir(dirRef.current);
        }

        const head = prevSnake[0];
        const d = dirRef.current;
        let newHead: Position;

        switch (d) {
          case 'UP':
            newHead = { x: head.x, y: head.y - 1 };
            break;
          case 'DOWN':
            newHead = { x: head.x, y: head.y + 1 };
            break;
          case 'LEFT':
            newHead = { x: head.x - 1, y: head.y };
            break;
          case 'RIGHT':
            newHead = { x: head.x + 1, y: head.y };
            break;
        }

        // Wall collision
        if (newHead.x < 0 || newHead.x >= GRID || newHead.y < 0 || newHead.y >= GRID) {
          setGameState('GAME_OVER');
          return prevSnake;
        }

        // Self collision (check against body excluding tail since it will move)
        const bodyToCheck = prevSnake.slice(0, -1);
        if (bodyToCheck.some((seg) => seg.x === newHead.x && seg.y === newHead.y)) {
          setGameState('GAME_OVER');
          return prevSnake;
        }

        const ate = newHead.x === food.x && newHead.y === food.y;
        const newSnake = [newHead, ...prevSnake];

        if (!ate) {
          newSnake.pop();
        } else {
          setScore((s) => s + 1);
          setFood(randomFood(newSnake));
        }

        return newSnake;
      });
    }, getInterval(score));

    return () => clearInterval(interval);
  }, [gameState, food, score]);

  // Determine cell class
  const getCellClass = useCallback(
    (x: number, y: number): string => {
      if (snake[0]?.x === x && snake[0]?.y === y) return 'snake-head';
      if (snake.some((s) => s.x === x && s.y === y)) return 'snake-body';
      if (food.x === x && food.y === y) return 'food';
      return '';
    },
    [snake, food],
  );

  const interval = gameState === 'PLAYING' ? getInterval(score) : BASE_INTERVAL;
  const speedPercent = Math.round(((BASE_INTERVAL - interval) / (BASE_INTERVAL - MIN_INTERVAL)) * 100);

  const handleDPad = useCallback(
    (d: Direction) => {
      if (gameState === 'IDLE' || gameState === 'GAME_OVER') {
        resetGame();
        // Apply direction after small delay
        setTimeout(() => changeDir(d), 10);
      } else {
        changeDir(d);
      }
    },
    [gameState, changeDir, resetGame],
  );

  return (
    <div className="game-wrapper">
      <div className="header">
        <h1>Snake</h1>
        <div className="scores">
          <span>Score: <strong>{score}</strong></span>
          <span>Best: <strong>{bestScore}</strong></span>
        </div>
      </div>

      <div className="board-container">
        <div
          className="board"
          style={
            { '--grid-size': GRID } as React.CSSProperties
          }
        >
          {Array.from({ length: GRID * GRID }, (_, i) => {
            const x = i % GRID;
            const y = Math.floor(i / GRID);
            const cls = getCellClass(x, y);
            return (
              <div
                key={i}
                className={`cell${cls ? ` ${cls}` : ''}`}
              />
            );
          })}
        </div>

        {/* Start overlay */}
        <div className={`overlay ${gameState !== 'IDLE' ? 'hidden' : ''}`}>
          <h2>Snake</h2>
          <p>Arrow keys, WASD, or on-screen controls</p>
          <button className="btn" onClick={resetGame}>Start Game</button>
        </div>

        {/* Pause overlay */}
        <div className={`overlay ${gameState !== 'PAUSED' ? 'hidden' : ''}`}>
          <h2>Paused</h2>
          <p>Press Space to resume</p>
          <button className="btn" onClick={togglePause}>Resume</button>
        </div>

        {/* Game over overlay */}
        <div className={`overlay ${gameState !== 'GAME_OVER' ? 'hidden' : ''}`}>
          <h2>Game Over</h2>
          <p className="score-result">Score: {score}</p>
          <p>{score >= bestScore && score > 0 ? 'New Best!' : `Best: ${bestScore}`}</p>
          <button className="btn" onClick={resetGame}>New Game</button>
        </div>
      </div>

      <div className="controls-bar">
        <button className="btn" onClick={togglePause} disabled={gameState === 'IDLE' || gameState === 'GAME_OVER'}>
          {gameState === 'PAUSED' ? 'Resume' : 'Pause'}
        </button>
        <button className="btn" onClick={resetGame}>Restart</button>
        <span className="speed-indicator">Speed: {speedPercent}%</span>
      </div>

      {/* On-screen D-pad */}
      <div className="dpad">
        <div className="dpad-btn empty" />
        <button className="dpad-btn" onClick={() => handleDPad('UP')} aria-label="Up">▲</button>
        <div className="dpad-btn empty" />
        <button className="dpad-btn" onClick={() => handleDPad('LEFT')} aria-label="Left">◀</button>
        <div className="dpad-btn empty" />
        <button className="dpad-btn" onClick={() => handleDPad('RIGHT')} aria-label="Right">▶</button>
        <div className="dpad-btn empty" />
        <button className="dpad-btn" onClick={() => handleDPad('DOWN')} aria-label="Down">▼</button>
        <div className="dpad-btn empty" />
      </div>
    </div>
  );
}
