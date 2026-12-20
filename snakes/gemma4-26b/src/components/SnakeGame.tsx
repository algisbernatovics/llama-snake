"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Point, Direction, GameState } from '@/types/game';

const GRID_SIZE = 20;
const INITIAL_SNAKE: Point[] = [
  { x: 10, y: 10 },
  { x: 10, y: 11 },
  { x: 10, y: 12 },
];
const INITIAL_DIRECTION: Direction = 'UP';
const INITIAL_SPEED = 150;
const MIN_SPEED = 50;
const SPEED_INCREMENT = 2;

export default function SnakeGame() {
  const [gameState, setGameState] = useState<GameState>({
    snake: INITIAL_SNAKE,
    food: { x: 5, y: 5 },
    direction: INITIAL_DIRECTION,
    nextDirection: INITIAL_DIRECTION,
    score: 0,
    bestScore: 0,
    isPaused: false,
    isGameOver: false,
    speed: INITIAL_SPEED,
  });

  const [highScore, setHighScore] = useState<number>(0);
  const gameLoopRef = useRef<NodeJS.Timeout | null>(null);

  // Load high score
  useEffect(() => {
    const saved = localStorage.getItem('snake-best-score');
    if (saved) {
      const parsed = parseInt(saved, 10);
      setHighScore(parsed);
      setGameState(prev => ({ ...prev, bestScore: parsed }));
    }
  }, []);

  // Update high score
  useEffect(() => {
    if (gameState.score > highScore) {
      setHighScore(gameState.score);
      localStorage.setItem('snake-best-score', gameState.score.toString());
      setGameState(prev => ({ ...prev, bestScore: gameState.score }));
    }
  }, [gameState.score, highScore]);

  const generateFood = useCallback((snake: Point[]): Point => {
    let newFood: Point;
    while (true) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      };
      // Check if food is on snake body
      const isOnSnake = snake.some(segment => segment.x === newFood.x && segment.y === newFood.y);
      if (!isOnSnake) break;
    }
    return newFood;
  }, []);

  const resetGame = () => {
    setGameState({
      snake: INITIAL_SNAKE,
      food: generateFood(INITIAL_SNAKE),
      direction: INITIAL_DIRECTION,
      nextDirection: INITIAL_DIRECTION,
      score: 0,
      bestScore: highScore,
      isPaused: false,
      isGameOver: false,
      speed: INITIAL_SPEED,
    });
  };

  const moveSnake = useCallback(() => {
    setGameState(prev => {
      if (prev.isGameOver || prev.isPaused) return prev;

      const currentDirection = prev.nextDirection;
      const head = prev.snake[0];
      const newHead = { ...head };

      // Update direction
      prev.direction = currentDirection;

      switch (currentDirection) {
        case 'UP': newHead.y -= 1; break;
        case 'DOWN': newHead.y += 1; break;
        case 'LEFT': newHead.x -= 1; break;
        case 'RIGHT': newHead.x += 1; break;
      }

      // Wall collision
      if (
        newHead.x < 0 ||
        newHead.x >= GRID_SIZE ||
        newHead.y < 0 ||
        newHead.y >= GRID_SIZE
      ) {
        return { ...prev, isGameOver: true };
      }

      // Self collision
      if (prev.snake.some(segment => segment.x === newHead.x && segment.y === newHead.y)) {
        return { ...prev, isGameOver: true };
      }

      const newSnake = [newHead, ...prev.snake];

      // Food collision
      if (newHead.x === prev.food.x && newHead.y === prev.food.y) {
        const newScore = prev.score + 10;
        return {
          ...prev,
          snake: newSnake,
          food: generateFood(newSnake),
          score: newScore,
          speed: Math.max(MIN_SPEED, INITIAL_SPEED - Math.floor(newScore / 50) * SPEED_INCREMENT),
        };
      }

      // Remove tail
      newSnake.pop();

      return {
        ...prev,
        snake: newSnake,
        direction: currentDirection,
      };
    });
  }, [generateFood]);

  // Game loop
  useEffect(() => {
    if (!gameState.isGameOver && !gameState.isPaused) {
      gameLoopRef.current = setTimeout(moveSnake, gameState.speed);
    }
    return () => {
      if (gameLoopRef.current) clearTimeout(gameLoopRef.current);
    };
  }, [gameState.isGameOver, gameState.isPaused, gameState.speed, moveSnake]);

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key;
      const { direction } = gameState;

      if ((key === 'ArrowUp' || key === 'w') && direction !== 'DOWN') {
        setGameState(prev => ({ ...prev, nextDirection: 'UP' }));
      } else if ((key === 'ArrowDown' || key === 's') && direction !== 'UP') {
        setGameState(prev => ({ ...prev, nextDirection: 'DOWN' }));
      } else if ((key === 'ArrowLeft' || key === 'a') && direction !== 'RIGHT') {
        setGameState(prev => ({ ...prev, nextDirection: 'LEFT' }));
      } else if ((key === 'ArrowRight' || key === 'd') && direction !== 'LEFT') {
        setGameState(prev => ({ ...prev, nextDirection: 'RIGHT' }));
      } else if (key === ' ') {
        setGameState(prev => ({ ...prev, isPaused: !prev.isPaused }));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState.direction]);

  const changeDirection = (newDir: Direction) => {
    const { direction } = gameState;
    if (
      (newDir === 'UP' && direction !== 'DOWN') ||
      (newDir === 'DOWN' && direction !== 'UP') ||
      (newDir === 'LEFT' && direction !== 'RIGHT') ||
      (newDir === 'RIGHT' && direction !== 'LEFT')
    ) {
      setGameState(prev => ({ ...prev, nextDirection: newDir }));
    }
  };

  const togglePause = () => {
    setGameState(prev => ({ ...prev, isPaused: !prev.isPaused }));
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-950 text-slate-100 p-4 font-sans">
      <div className="mb-6 text-center">
        <h1 className="text-4xl font-bold mb-2 tracking-tight text-emerald-500">SNAKE</h1>
        <div className="flex gap-8 text-xl font-mono">
          <div className="flex flex-col">
            <span className="text-slate-400 text-xs uppercase tracking-widest">Score</span>
            <span className="text-emerald-400">{gameState.score}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-slate-400 text-xs uppercase tracking-widest">Best</span>
            <span className="text-amber-400">{gameState.bestScore}</span>
          </div>
        </div>
      </div>

      <div className="relative group">
        {/* Grid Container */}
        <div 
          className="grid bg-slate-900 border-4 border-slate-800 rounded-lg overflow-hidden shadow-2xl"
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${GRID_SIZE}, minmax(0, 1fr))`,
            width: 'min(90vw, 400px)',
            height: 'min(90vw, 400px)',
          }}
        >
          {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, i) => {
            const x = i % GRID_SIZE;
            const y = Math.floor(i / GRID_SIZE);
            const isSnakeHead = gameState.snake[0].x === x && gameState.snake[0].y === y;
            const isSnakeBody = gameState.snake.some(s => s.x === x && s.y === y);
            const isFood = gameState.food.x === x && gameState.food.y === y;

            return (
              <div
                key={i}
                className={`w-full h-full transition-colors duration-150 ${
                  isSnakeHead 
                    ? 'bg-emerald-400 rounded-sm z-10 shadow-[0_0_8px_rgba(52,211,153,0.6)]' 
                    : isSnakeBody 
                      ? 'bg-emerald-600/80 rounded-sm' 
                      : isFood 
                        ? 'bg-rose-500 rounded-full animate-pulse scale-75' 
                        : 'border-[0.5px] border-slate-800/30'
                }`}
              />
            );
          })}
        </div>

        {/* Overlays */}
        {(gameState.isGameOver || gameState.isPaused) && (
          <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm flex flex-col items-center justify-center z-20 rounded-lg transition-all">
            {gameState.isGameOver ? (
              <>
                <h2 className="text-3xl font-bold text-rose-500 mb-2">GAME OVER</h2>
                <p className="text-xl mb-6">Final Score: <span className="text-emerald-400">{gameState.score}</span></p>
                <button
                  onClick={resetGame}
                  className="px-8 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-full transition-transform active:scale-95 shadow-lg"
                >
                  Try Again
                </button>
              </>
            ) : (
              <>
                <h2 className="text-3xl font-bold text-slate-100 mb-6">PAUSED</h2>
                <button
                  onClick={togglePause}
                  className="px-8 py-3 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-full transition-transform active:scale-95 shadow-lg"
                >
                  Resume
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="mt-8 w-full max-w-[400px] flex flex-col items-center gap-4">
        <div className="grid grid-cols-3 gap-2">
          <div />
          <ControlButton icon="▲" onClick={() => changeDirection('UP')} />
          <div />
          <ControlButton icon="◀" onClick={() => changeDirection('LEFT')} />
          <ControlButton icon="▼" onClick={() => changeDirection('DOWN')} />
          <ControlButton icon="▶" onClick={() => changeDirection('RIGHT')} />
        </div>
        
        <div className="flex gap-4 mt-2">
          <button
            onClick={togglePause}
            disabled={gameState.isGameOver}
            className="px-6 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg font-medium transition-colors disabled:opacity-50"
          >
            {gameState.isPaused ? 'Resume' : 'Pause'}
          </button>
          <button
            onClick={resetGame}
            className="px-6 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg font-medium transition-colors"
          >
            Restart
          </button>
        </div>
      </div>
    </div>
  );
}

function ControlButton({ icon, onClick }: { icon: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-14 h-14 flex items-center justify-center bg-slate-800 hover:bg-slate-700 active:bg-slate-600 text-2xl rounded-xl shadow-lg transition-all active:scale-90 select-none"
    >
      {icon}
    </button>
  );
}
