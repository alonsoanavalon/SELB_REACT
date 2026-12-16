import { act, fireEvent, render, screen } from "@testing-library/react";
import Wisconsin from "./Wisconsin";

const mockStore = {};

jest.mock("idb-keyval", () => ({
  getMany: async () => ["7", { id: "3" }],
  get: async (key) => mockStore[key],
  set: async (key, value) => {
    mockStore[key] = value;
  },
  update: async (key, updater) => {
    mockStore[key] = updater(mockStore[key]);
  },
}));
jest.mock("../../hooks/useDisableBack", () => ({ __esModule: true, default: () => {} }));
jest.mock("react-router-dom", () => ({ useNavigate: () => () => {} }));

const FIRST_ITEM = 1161;
const originalAudio = window.Audio;
let sounds;

// Fixed sequence: the decks always come out the same, so a failure is repeatable.
function seedRandom(seed) {
  let state = seed;
  jest.spyOn(Math, "random").mockImplementation(() => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  });
}

beforeEach(() => {
  Object.keys(mockStore).forEach((key) => delete mockStore[key]);
  sounds = [];
  jest.useFakeTimers("modern");
  window.Audio = function Audio(url) {
    sounds.push(url);
    this.play = () => {};
  };
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  window.Audio = originalAudio;
});

const wait = (ms) => act(() => { jest.advanceTimersByTime(ms); });
const press = (text) => fireEvent.click(screen.getByText(text));
const tap = (card) => fireEvent.click(screen.getByAltText(card));

// Tutorial cards only move on with the right answer, so both sides are tried.
function passTutorials() {
  for (let i = 0; i < 12 && !screen.queryByText("Continuar"); i++) {
    tap(i % 2 ? "Card Two" : "Card One");
    wait(3000);
  }
  press("Continuar");
}

// Answers `count` cards, each with its own time, and returns what the child heard.
function playLevel(count, firstTime) {
  return Array.from({ length: count }, (_, index) => {
    const time = firstTime + index * 10;
    wait(time);
    tap(index % 3 ? "Card One" : "Card Two");
    const answer = sounds.pop() === "/sounds/wisconsin-correct.wav" ? 1 : 0;
    wait(2000);
    return { answer, time };
  });
}

async function saveAndRead() {
  await act(async () => { press("Guardar Test"); });
  const [info, choices] = mockStore.completedTests[0];
  const items = Object.keys(choices).map(Number);
  expect(info.instrument).toBe(27);
  expect(items).toEqual(Array.from({ length: 84 }, (_, index) => FIRST_ITEM + index));
  return Array.from({ length: 42 }, (_, index) => ({
    answer: choices[FIRST_ITEM + index * 2],
    time: choices[FIRST_ITEM + index * 2 + 1],
  }));
}

function playTwoLevels() {
  render(<Wisconsin />);
  press("Continuar");
  passTutorials();
  const level1 = playLevel(12, 1000);
  passTutorials();
  return [...level1, ...playLevel(12, 2000)];
}

test.each([1, 2, 3, 4, 5])(
  "every card keeps its own answer and time through the three levels (deck %i)",
  async (seed) => {
    seedRandom(seed);
    const played = playTwoLevels();
    press("Continuar al nivel 3");
    passTutorials();
    played.push(...playLevel(18, 3000));

    expect(await saveAndRead()).toEqual(played);
  }
);

test("finishing after level 2 still saves level 3 as zeros", async () => {
  seedRandom(1);
  const played = playTwoLevels();
  press("Finalizar test");

  const saved = await saveAndRead();
  expect(saved.slice(0, 24)).toEqual(played);
  expect(saved.slice(24)).toEqual(Array(18).fill({ answer: 0, time: 0 }));
});
