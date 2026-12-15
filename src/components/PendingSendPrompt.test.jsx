import React from 'react';
import { act, render } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { get } from 'idb-keyval';
import Swal from 'sweetalert2';
import PendingSendPrompt, { CHECK_INTERVAL_MS, SNOOZE_MS } from './PendingSendPrompt';
import { describeResult, hasSession, listPendingKeys, sendPending } from '../services/pendingTests';
import { readSelectedStudy } from '../services/studySelection';

jest.mock('idb-keyval', () => ({ get: jest.fn(), set: jest.fn() }));
jest.mock('sweetalert2', () => ({ fire: jest.fn(), close: jest.fn(), isVisible: jest.fn(() => false) }));
jest.mock('../services/pendingTests', () => ({
  listPendingKeys: jest.fn(),
  hasSession: jest.fn(),
  sendPending: jest.fn(),
  describeResult: jest.fn(),
}));
jest.mock('../services/studySelection', () => ({ readSelectedStudy: jest.fn() }));

let navigate;
function CaptureNavigate() {
  navigate = useNavigate();
  return null;
}

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <CaptureNavigate />
      <PendingSendPrompt />
    </MemoryRouter>
  );

const goTo = async (path) => {
  await act(async () => {
    navigate(path);
  });
  await flush();
};

const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
};

const tick = async (ms) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
  await flush();
};

beforeEach(() => {
  jest.useFakeTimers();
  get.mockResolvedValue({ id: 7 });
  describeResult.mockImplementation((result) => ({ icon: 'info', title: `resultado ${result.status}`, text: '' }));
  listPendingKeys.mockResolvedValue(['a', 'b', 'c']);
  hasSession.mockReturnValue(true);
  readSelectedStudy.mockResolvedValue({ studyId: 2, name: 'Estudio 2026', year: '2026' });
  sendPending.mockResolvedValue({ status: 'sent', sent: 3, created: 3, updated: 0 });
  Swal.fire.mockReset();
  Swal.isVisible.mockReturnValue(false);
  Swal.fire.mockResolvedValue({ isConfirmed: false, isDismissed: true });
  Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
});

afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
});

const prompts = () => Swal.fire.mock.calls.filter(([options]) => options && options.showCancelButton);

describe('PendingSendPrompt', () => {
  test('asks on load when there are pending tests, connection and session', async () => {
    renderAt('/');
    await flush();
    expect(prompts()).toHaveLength(1);
    const options = prompts()[0][0];
    expect(options.text).toBe('Tienes 3 tests sin enviar al estudio Estudio 2026. Hay conexión. ¿Enviarlos ahora?');
    expect(options.confirmButtonText).toBe('Enviar ahora');
    expect(options.cancelButtonText).toBe('Más tarde');
  });

  test('never sends without the click', async () => {
    renderAt('/');
    await flush();
    expect(sendPending).not.toHaveBeenCalled();
  });

  test('sends and shows the result when the user accepts', async () => {
    Swal.fire.mockResolvedValueOnce({ isConfirmed: true });
    renderAt('/');
    await flush();
    expect(sendPending).toHaveBeenCalledTimes(1);
    expect(Swal.fire).toHaveBeenCalledWith(expect.objectContaining({ title: 'resultado sent' }));
  });

  test('does not ask without pending tests, connection, session or study', async () => {
    listPendingKeys.mockResolvedValue([]);
    const view = renderAt('/');
    await flush();
    expect(prompts()).toHaveLength(0);
    listPendingKeys.mockResolvedValue(['a', 'b', 'c']);

    hasSession.mockReturnValue(false);
    await tick(CHECK_INTERVAL_MS);
    expect(prompts()).toHaveLength(0);
    hasSession.mockReturnValue(true);

    Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });
    await tick(CHECK_INTERVAL_MS);
    expect(prompts()).toHaveLength(0);
    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });

    readSelectedStudy.mockResolvedValue(null);
    await tick(CHECK_INTERVAL_MS);
    expect(prompts()).toHaveLength(0);
    view.unmount();
  });

  test('"Más tarde" snoozes for 15 minutes, then asks again on the next check', async () => {
    renderAt('/');
    await flush();
    expect(prompts()).toHaveLength(1);

    await tick(CHECK_INTERVAL_MS);
    await tick(CHECK_INTERVAL_MS);
    expect(prompts()).toHaveLength(1);

    await tick(SNOOZE_MS);
    expect(prompts().length).toBeGreaterThanOrEqual(2);
    expect(SNOOZE_MS).toBe(15 * 60 * 1000);
    expect(CHECK_INTERVAL_MS).toBe(5 * 60 * 1000);
  });

  test('the online event triggers a check (after the snooze)', async () => {
    Swal.fire.mockResolvedValue({ isConfirmed: false, isDismissed: true });
    renderAt('/');
    await flush();
    await tick(SNOOZE_MS + 1);
    const before = prompts().length;
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });
    await flush();
    expect(prompts().length).toBeGreaterThan(before - 1);
  });

  test('does not stack prompts while one is open', async () => {
    Swal.fire.mockReturnValue(new Promise(() => {}));
    renderAt('/');
    await flush();
    await tick(CHECK_INTERVAL_MS);
    await tick(CHECK_INTERVAL_MS);
    expect(prompts()).toHaveLength(1);
  });
});

describe('only on the home screen', () => {
  test('never asks during a test: not on load, on the timer or when the connection returns', async () => {
    renderAt('/wally');
    await flush();
    await tick(CHECK_INTERVAL_MS * 2);
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });
    await flush();
    expect(prompts()).toHaveLength(0);
  });

  test('asks as soon as the finished test returns to the home screen', async () => {
    renderAt('/wally');
    await flush();
    await goTo('/');
    expect(prompts()).toHaveLength(1);
  });

  test('a newly finished test is asked about even after "Más tarde"', async () => {
    renderAt('/');
    await flush();
    expect(prompts()).toHaveLength(1);

    await goTo('/wally');
    await goTo('/');
    expect(prompts()).toHaveLength(1);

    await goTo('/wally');
    // Same number of tests: the student repeated one and it was replaced.
    listPendingKeys.mockResolvedValue(['a', 'b', 'd']);
    await goTo('/');
    expect(prompts()).toHaveLength(2);
  });

  test('waits for the "saved" message that is still closing', async () => {
    Swal.isVisible.mockReturnValue(true);
    renderAt('/wally');
    await goTo('/');
    expect(prompts()).toHaveLength(0);
    Swal.isVisible.mockReturnValue(false);
    await tick(1000);
    expect(prompts()).toHaveLength(1);
  });

  test('an open question is closed when the user leaves the home screen', async () => {
    Swal.fire.mockReturnValue(new Promise(() => {}));
    renderAt('/');
    await flush();
    await goTo('/wally');
    expect(Swal.close).toHaveBeenCalledTimes(1);
  });
});
