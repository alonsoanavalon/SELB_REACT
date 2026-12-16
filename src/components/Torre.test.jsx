import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { get, getMany, set } from 'idb-keyval';
import Swal from 'sweetalert2';
import Torre from './Torre';
import { CORRECT_ANSWERS, TIME_LIMIT_IN_SECONDS } from './constants';

// Plays the whole test on the real screen; only dragging, dialogs and storage are faked.
let mockOnDragEnd;

jest.mock('idb-keyval', () => ({ get: jest.fn(), getMany: jest.fn(), set: jest.fn(), update: jest.fn() }));
jest.mock('sweetalert2', () => ({ __esModule: true, default: { fire: jest.fn() } }));
jest.mock('react-beautiful-dnd', () => ({
  DragDropContext: ({ onDragEnd, children }) => {
    mockOnDragEnd = onDragEnd;
    return children;
  },
  Droppable: ({ droppableId, children }) => (
    <div data-stick={droppableId}>{children({ droppableProps: {}, innerRef: () => {} }, {})}</div>
  ),
  Draggable: ({ draggableId }) => <i data-ball={draggableId} />,
}));

const FIRST_ITEM_ID = 347;
const EXERCISES = 12;
const IDEAL_MOVES = [2, 2, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5];

const wait = async (ms) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};
const waitSeconds = async (seconds) => {
  for (let i = 0; i < seconds; i += 1) await wait(1000);
};
const exercise = () => {
  const title = Array.from(document.querySelectorAll('h5')).find((h5) => /^Ejercicio/.test(h5.textContent));
  return title ? Number(title.textContent.replace('Ejercicio ', '')) : 0;
};
const sticks = () =>
  ['0', '1', '2'].map((id) =>
    Array.from(document.querySelectorAll(`[data-stick="${id}"] [data-ball]`)).map((ball) => ball.dataset.ball)
  );
const move = async ([ball, from, to]) => {
  await act(async () => {
    mockOnDragEnd({ draggableId: ball, source: { droppableId: from }, destination: { droppableId: to } });
  });
};
const pressNext = async () => {
  await act(async () => {
    fireEvent.click(screen.getByText('Siguiente'));
  });
  await wait(0);
};

// Shortest list of moves for the exercise on screen.
const solution = () => {
  const answer = CORRECT_ANSWERS[exercise() + 1];
  const goal = JSON.stringify([answer[0], answer[1], answer[2]]);
  const queue = [[sticks(), []]];
  const seen = new Set();
  while (queue.length) {
    const [state, moves] = queue.shift();
    const key = JSON.stringify(state);
    if (key === goal) return moves;
    if (!seen.has(key)) {
      seen.add(key);
      for (let from = 0; from < 3; from += 1) {
        for (let to = 0; to < 3; to += 1) {
          if (from !== to && state[from].length > 0 && state[to].length < to + 1) {
            const next = state.map((stick) => stick.slice());
            const ball = next[from].shift();
            next[to].unshift(ball);
            queue.push([next, [...moves, [ball, String(from), String(to)]]]);
          }
        }
      }
    }
  }
  throw new Error('no solution');
};
const solve = async () => {
  for (const step of solution()) await move(step);
  await wait(700);
};
const solveUntil = async (last) => {
  while (exercise() < last) {
    const current = exercise();
    await solve();
    expect(exercise()).toBe(current + 1);
  }
};

const start = async () => {
  render(<Torre />);
  await wait(0);
  await pressNext();
  await pressNext();
  expect(exercise()).toBe(1);
};
const finish = async () => {
  while (exercise() < EXERCISES) await solve();
  await solve();
  await wait(0);
  const [, [[info, answers]]] = set.mock.calls.find(([key]) => key === 'completedTests');
  expect(info.instrument).toBe(9);
  expect(Object.keys(answers).map(Number)).toEqual(IDEAL_MOVES.map((_, index) => FIRST_ITEM_ID + index));
  return (number) => answers[FIRST_ITEM_ID + number - 1].options;
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  window.HTMLMediaElement.prototype.play = jest.fn();
  document.body.insertAdjacentHTML('afterbegin', '<header></header>');
  get.mockImplementation(async (key) => (key === 'selectedStudentName' ? 'N' : []));
  getMany.mockResolvedValue([1, { id: 1 }]);
  Swal.fire.mockImplementation(async ({ preConfirm }) => {
    if (preConfirm) await preConfirm();
    return { isConfirmed: true };
  });
});

afterEach(() => {
  document.querySelector('header').remove();
  jest.useRealTimers();
});

test('stores the twelve exercises with their exact moves', async () => {
  await start();
  const item = await finish();

  IDEAL_MOVES.forEach((moves, index) => {
    expect(item(index + 1)).toMatchObject({ tries: moves, correctOrder: true, timePenalization: 0 });
  });
});

test('solving after the time is over shows the next exercise, not the one after', async () => {
  await start();
  await solveUntil(8);
  const moves = solution();
  for (const step of moves.slice(0, -1)) await move(step);
  await waitSeconds(TIME_LIMIT_IN_SECONDS + 2);
  await move(moves[moves.length - 1]);
  await wait(700);
  expect(exercise()).toBe(9);

  const item = await finish();
  // The late exercise is stored as before: out of time, with the final order it reached.
  expect(item(8)).toMatchObject({ tries: 21, correctOrder: true, timePenalization: 2 });
  expect(item(9)).toMatchObject({ tries: 5, correctOrder: true, timePenalization: 0 });
});

test('a wrong move after the time is over does not count in the next exercise', async () => {
  await start();
  await waitSeconds(TIME_LIMIT_IN_SECONDS + 2);
  await waitSeconds(1);
  await move(solution()[0]);
  await wait(700);
  expect(exercise()).toBe(2);
  await waitSeconds(3);

  const item = await finish();
  expect(item(1)).toMatchObject({ tries: 21, correctOrder: false, timePenalization: 2 });
  expect(item(2)).toMatchObject({ tries: 2, correctOrder: true, firstTouchTimer: 3 });
});

test('pressing "Siguiente" after the time is over leaves the next exercise playable', async () => {
  await start();
  await waitSeconds(TIME_LIMIT_IN_SECONDS + 2);
  await pressNext();
  expect(exercise()).toBe(2);
  await move(solution()[0]);
  await wait(700);
  expect(exercise()).toBe(2);

  const item = await finish();
  expect(item(1)).toMatchObject({ correctOrder: false, timePenalization: 2 });
  expect(item(2)).toMatchObject({ tries: 2, correctOrder: true, timePenalization: 0 });
});

test('pressing "Siguiente" right after solving does not skip an exercise', async () => {
  await start();
  for (const step of solution()) await move(step);
  await pressNext();
  await wait(700);
  expect(exercise()).toBe(2);
  await finish();
});
