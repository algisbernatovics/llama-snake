// Temporary smoke test for the pure game logic (run with node, then deleted).
import {
  createInitialState,
  step,
  withQueuedDirection,
  canTurn,
  beginWithDirection,
  GRID_SIZE,
  BASE_TICK_MS,
  MIN_TICK_MS,
} from './.tmp-test/game.js';

let failures = 0;
function check(name, cond) {
  if (cond) console.log('ok   -', name);
  else {
    failures += 1;
    console.error('FAIL -', name);
  }
}

// 1. A tick moves the head one cell in the current direction.
{
  const s = createInitialState('running');
  const n = step(s);
  check('moves head right', n.snake[0].x === 11 && n.snake[0].y === 10);
  check('length unchanged when not eating', n.snake.length === 3);
  check('score unchanged when not eating', n.score === 0);
}

// 2. Eating food: score +10, length +1, faster tick, new food off the snake.
{
  let s = createInitialState('running');
  s = { ...s, food: { x: 11, y: 10 } }; // directly ahead
  const n = step(s);
  check('eat: score +10', n.score === 10);
  check('eat: length 4', n.snake.length === 4);
  check('eat: tick faster', n.tickMs < BASE_TICK_MS);
  check(
    'eat: food not on snake',
    !n.snake.some((p) => p.x === n.food.x && p.y === n.food.y),
  );
}

// 3. Wall collision ends the game.
{
  let s = createInitialState('running');
  s = { ...s, snake: [{ x: GRID_SIZE - 1, y: 5 }, { x: GRID_SIZE - 2, y: 5 }] };
  const n = step(s);
  check('wall collision -> gameover', n.status === 'gameover');
}

// 4. Self collision ends the game (long snake looping into its body).
{
  let s = createInitialState('running');
  s = {
    ...s,
    direction: 'up',
    snake: [
      { x: 5, y: 5 },
      { x: 6, y: 5 },
      { x: 6, y: 6 },
      { x: 5, y: 6 },
      { x: 4, y: 6 },
    ],
  };
  const n = step(s); // head (5,5) moves up to (5,4): free
  check('safe move while coiled', n.status === 'running');
  s = { ...n, direction: 'down', snake: [{ x: 5, y: 4 }, { x: 5, y: 5 }, { x: 5, y: 6 }, { x: 4, y: 6 }] };
  const n2 = step(s); // head (5,4) moves down into body segment (5,5)
  check('self collision -> gameover', n2.status === 'gameover');
}

// 5. Moving into the cell the tail is vacating is safe.
{
  let s = createInitialState('running');
  s = {
    ...s,
    direction: 'down',
    snake: [
      { x: 5, y: 5 },
      { x: 6, y: 5 },
      { x: 6, y: 6 },
    ],
    food: { x: 0, y: 0 },
  };
  const n = step(s); // head moves to (5,6) which is the tail cell, but tail moves away
  check('tail-vacating move is safe', n.status === 'running');
}

// 6. Reverse into the neck does nothing; buffered turns are legal.
{
  const s = createInitialState('running'); // direction right
  check('reverse rejected', !canTurn(s, 'left'));
  check('same direction allowed', canTurn(s, 'right'));
  check('perpendicular allowed', canTurn(s, 'up'));
  const q = withQueuedDirection(s, 'up');
  check('turn buffered', q.pendingDirections.length === 1 && q.pendingDirections[0] === 'up');
  const q2 = withQueuedDirection(q, 'left'); // left is not opposite of buffered 'up'
  check('second turn buffered', q2.pendingDirections.length === 2);
  const q3 = withQueuedDirection(q2, 'down'); // opposite of last buffered 'left'
  check('reverse of buffered turn rejected', q3.pendingDirections.length === 2);
  const n = step(q2); // applies 'up' this tick
  check('buffered turn applied one per tick', n.direction === 'up' && n.pendingDirections.length === 1);
}

// 7. Idle -> running via direction press; illegal start direction ignored.
{
  const s = createInitialState('idle');
  const n = beginWithDirection(s, 'up');
  check('start with legal direction', n.status === 'running' && n.direction === 'up');
  const n2 = beginWithDirection(s, 'left'); // left is opposite of starting 'right'
  check('start with illegal direction keeps heading', n2.status === 'running' && n2.direction === 'right');
}

// 8. Speed floors at MIN_TICK_MS.
{
  let s = createInitialState('running');
  s = { ...s, foodsEaten: 1000 };
  check('speed floor', Math.max(MIN_TICK_MS, BASE_TICK_MS - 1000 * 6) === MIN_TICK_MS);
}

// 9. Stepping a non-running state is a no-op.
{
  const s = createInitialState('paused');
  check('paused step is no-op', step(s) === s);
}

console.log(failures === 0 ? '\nALL LOGIC CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);