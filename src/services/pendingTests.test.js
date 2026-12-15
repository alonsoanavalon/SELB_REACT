import { get, set } from 'idb-keyval';
import {
  BATCH_SIZE,
  countPending,
  describeResult,
  sendPending,
} from './pendingTests';
import { SELECTED_STUDY_KEY } from './studySelection';

jest.mock('idb-keyval', () => ({ get: jest.fn(), set: jest.fn() }));

let store;
const makeTests = (n) =>
  Array.from({ length: n }, (_, i) => [{ instrument: 1, student_id: i, user_id: 7, date: '2026/12/10' }, { 1: 'a' }]);

const okResponse = (body) => ({ ok: true, status: 200, json: async () => body });
const batchOk = (instruments) =>
  okResponse({ createdCounter: instruments.length, updatedCounter: 0 });

beforeEach(() => {
  store = {
    userData: { id: 7, role: 'Evaluator' },
    [SELECTED_STUDY_KEY]: { userId: 7, studyId: 2, name: 'Estudio 2026', year: '2026', savedAt: 'x' },
  };
  get.mockImplementation(async (key) => store[key]);
  set.mockImplementation(async (key, value) => {
    store[key] = value;
  });
  global.fetch = jest.fn();
  Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
});

afterEach(() => {
  delete global.fetch;
});

describe('countPending', () => {
  test('counts completed tests and tolerates missing data', async () => {
    expect(await countPending()).toBe(0);
    store.completedTests = makeTests(3);
    expect(await countPending()).toBe(3);
    store.completedTests = 'broken';
    expect(await countPending()).toBe(0);
  });
});

describe('sendPending', () => {
  test('sends batches of 30 with the stored study and removes only confirmed tests', async () => {
    store.completedTests = makeTests(65);
    global.fetch.mockImplementation(async (url, options) => batchOk(JSON.parse(options.body).instruments));

    const result = await sendPending();

    expect(BATCH_SIZE).toBe(30);
    expect(result).toMatchObject({ status: 'sent', total: 65, sent: 65, created: 65, updated: 0, remaining: 0 });
    const bodies = global.fetch.mock.calls.map(([, options]) => JSON.parse(options.body));
    expect(bodies.map((b) => b.instruments.length)).toEqual([30, 30, 5]);
    expect(bodies.every((b) => b.studyId === 2)).toBe(true);
    expect(bodies.every((b) => b.acceptsPartial === true)).toBe(true);
    expect(global.fetch.mock.calls[0][0]).toMatch(/\/newevaluation$/);
    expect(global.fetch.mock.calls[0][1]).toMatchObject({ method: 'POST', credentials: 'include' });
    expect(store.completedTests).toEqual([]);
  });

  test('a failing batch keeps it and the following ones (partial)', async () => {
    store.completedTests = makeTests(65);
    global.fetch
      .mockImplementationOnce(async (url, options) => batchOk(JSON.parse(options.body).instruments))
      .mockResolvedValueOnce({ ok: false, status: 500, statusText: 'Server Error', json: async () => ({}) });

    const result = await sendPending();

    expect(result).toMatchObject({ status: 'partial', sent: 30, remaining: 35 });
    expect(store.completedTests).toHaveLength(35);
    expect(store.completedTests[0][0].student_id).toBe(30);
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  test('a batch the server did not fully confirm is not removed', async () => {
    store.completedTests = makeTests(4);
    global.fetch.mockResolvedValue(okResponse({ createdCounter: 3, updatedCounter: 0 }));
    const result = await sendPending();
    expect(result.status).toBe('error');
    expect(store.completedTests).toHaveLength(4);
  });

  test('a test the server rejects stays on the tablet and does not block the others', async () => {
    store.completedTests = makeTests(35);
    global.fetch.mockImplementation(async (url, options) => {
      const { instruments } = JSON.parse(options.body);
      // The 3rd test of the first batch cannot be saved on the server.
      return instruments.length === 30
        ? okResponse({ createdCounter: 29, updatedCounter: 0, failedIndexes: [3] })
        : okResponse({ createdCounter: instruments.length, updatedCounter: 0, failedIndexes: [] });
    });

    const result = await sendPending();

    expect(global.fetch).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({ status: 'partial', sent: 34, rejected: 1, remaining: 1 });
    expect(store.completedTests).toEqual([makeTests(35)[2]]);
    expect(describeResult(result).text).toMatch(/1 test no se pudo guardar/);
  });

  test('when every test is rejected nothing is removed and the user is told', async () => {
    store.completedTests = makeTests(2);
    global.fetch.mockResolvedValue(okResponse({ createdCounter: 0, updatedCounter: 0, failedIndexes: [1, 2] }));
    const result = await sendPending();
    expect(result).toMatchObject({ status: 'error', code: 'TESTS_REJECTED', rejected: 2, remaining: 2 });
    expect(store.completedTests).toHaveLength(2);
    expect(describeResult(result).text).toMatch(/respaldo/);
  });

  test('a request that never answers is aborted and the tests are kept', async () => {
    jest.useFakeTimers();
    store.completedTests = makeTests(2);
    global.fetch.mockImplementation((url, options) => new Promise((resolve, reject) => {
      if (options.signal) options.signal.addEventListener('abort', () => reject(new Error('aborted')));
    }));
    const pending = sendPending();
    for (let i = 0; i < 50 && global.fetch.mock.calls.length === 0; i += 1) {
      await Promise.resolve();
    }
    expect(global.fetch).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(120000);
    const result = await pending;
    jest.useRealTimers();
    expect(result).toMatchObject({ status: 'offline', remaining: 2 });
    expect(store.completedTests).toHaveLength(2);
  });

  test('401 keeps every test and reports an expired session', async () => {
    store.completedTests = makeTests(40);
    global.fetch.mockResolvedValue({ ok: false, status: 401, json: async () => ({}) });
    const result = await sendPending();
    expect(result).toMatchObject({ status: 'sessionExpired', sent: 0, remaining: 40 });
    expect(store.completedTests).toHaveLength(40);
  });

  test('offline sends nothing', async () => {
    store.completedTests = makeTests(2);
    Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });
    expect((await sendPending()).status).toBe('offline');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('a network failure keeps the tests and reports offline', async () => {
    store.completedTests = makeTests(2);
    global.fetch.mockRejectedValue(new TypeError('Failed to fetch'));
    const result = await sendPending();
    expect(result.status).toBe('offline');
    expect(store.completedTests).toHaveLength(2);
  });

  test('without a study of this user nothing is sent', async () => {
    store.completedTests = makeTests(2);
    store[SELECTED_STUDY_KEY] = { userId: 99, studyId: 2, name: 'x', year: 'y', savedAt: 'x' };
    expect((await sendPending()).status).toBe('noStudy');
    delete store[SELECTED_STUDY_KEY];
    expect((await sendPending()).status).toBe('noStudy');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('nothing pending is an empty result', async () => {
    expect((await sendPending()).status).toBe('empty');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('a rejected study keeps the tests and exposes the error code', async () => {
    store.completedTests = makeTests(2);
    global.fetch.mockResolvedValue({ ok: false, status: 400, statusText: 'Bad Request', json: async () => ({ error: 'STUDY_NOT_FOUND' }) });
    const result = await sendPending();
    expect(result).toMatchObject({ status: 'error', code: 'STUDY_NOT_FOUND', remaining: 2 });
    expect(store.completedTests).toHaveLength(2);
  });

  test('a test completed while sending is kept', async () => {
    store.completedTests = makeTests(2);
    const late = makeTests(1)[0];
    late[0].student_id = 500;
    global.fetch.mockImplementation(async (url, options) => {
      store.completedTests = [...store.completedTests, late];
      return batchOk(JSON.parse(options.body).instruments);
    });
    const result = await sendPending();
    expect(result.status).toBe('sent');
    expect(store.completedTests).toHaveLength(1);
    expect(store.completedTests[0][0].student_id).toBe(500);
  });

  test('two sends never overlap', async () => {
    store.completedTests = makeTests(2);
    let release;
    global.fetch.mockImplementation(
      (url, options) =>
        new Promise((resolve) => {
          release = () => resolve(batchOk(JSON.parse(options.body).instruments));
        })
    );
    const first = sendPending();
    await new Promise((resolve) => setTimeout(resolve, 0));
    const second = await sendPending();
    expect(second.status).toBe('busy');
    expect(global.fetch).toHaveBeenCalledTimes(1);
    release();
    expect((await first).status).toBe('sent');
    global.fetch.mockImplementation(async () => batchOk([]));
    expect((await sendPending()).status).toBe('empty');
  });
});

describe('describeResult', () => {
  test('uses the user-facing texts', () => {
    expect(describeResult({ status: 'sent', sent: 5, created: 3, updated: 2 }).title).toBe(
      'Se enviaron 5 tests: 3 nuevos, 2 actualizados'
    );
    expect(describeResult({ status: 'partial', sent: 30, total: 65, remaining: 35 }).text).toMatch(/35/);
    expect(describeResult({ status: 'sessionExpired' }).text).toBe(
      'Inicia sesión para enviar tus tests; siguen guardados en la tablet.'
    );
    expect(describeResult({ status: 'offline' }).title).toMatch(/conexión/i);
  });
});
