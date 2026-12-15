import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { get, set } from 'idb-keyval';
import Swal from 'sweetalert2';
import StudyBadge from './StudyBadge';

jest.mock('idb-keyval', () => ({ get: jest.fn(), set: jest.fn() }));
jest.mock('axios');
jest.mock('sweetalert2', () => ({ fire: jest.fn(), isVisible: jest.fn(() => false) }));

let store;
const studies = [
  { id: 1, name: 'Estudio 2025', year: '2025', active: '1' },
  { id: 2, name: 'Estudio 2026', year: '2026', active: '1' },
];

beforeEach(() => {
  store = { userData: { id: 7, role: 'Evaluator' }, 'studies/active': studies, completedTests: [] };
  get.mockImplementation(async (key) => store[key]);
  set.mockImplementation(async (key, value) => {
    store[key] = value;
  });
  axios.get.mockResolvedValue({ data: { currentStudy: null } });
  axios.post.mockResolvedValue({ data: { changed: true } });
  Swal.fire.mockReset();
  serverStudy(null);
  Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
});

function serverStudy(currentStudy) {
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({ currentStudy }) }));
}

afterEach(() => {
  delete global.fetch;
});

const stored = (userId, studyId = 2) => ({
  userId,
  studyId,
  name: studyId === 2 ? 'Estudio 2026' : 'Estudio 2025',
  year: studyId === 2 ? '2026' : '2025',
  savedAt: 'x',
});

describe('StudyBadge study gate', () => {
  test('asks for the study when none is stored and saves the choice', async () => {
    render(<StudyBadge />);
    expect(await screen.findByText('Selecciona el estudio de esta tablet')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Estudio'), { target: { value: '2' } });
    fireEvent.click(screen.getByText('Guardar estudio'));
    expect(await screen.findByText('Estudio: Estudio 2026 (2026)')).toBeInTheDocument();
    expect(store.selectedStudy).toMatchObject({ userId: 7, studyId: 2, name: 'Estudio 2026', year: '2026' });
    await waitFor(() => expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/\/me\/study$/), { studyId: 2 }));
    expect(screen.queryByText('Selecciona el estudio de esta tablet')).not.toBeInTheDocument();
  });

  test('asks again when the stored study belongs to another user', async () => {
    store.selectedStudy = stored(99);
    render(<StudyBadge />);
    expect(await screen.findByText('Selecciona el estudio de esta tablet')).toBeInTheDocument();
    expect(screen.queryByText(/Estudio: /)).not.toBeInTheDocument();
  });

  test('loads the stored study without asking', async () => {
    store.selectedStudy = stored(7);
    render(<StudyBadge />);
    expect(await screen.findByText('Estudio: Estudio 2026 (2026)')).toBeInTheDocument();
    expect(screen.queryByText('Selecciona el estudio de esta tablet')).not.toBeInTheDocument();
  });

  test('the study of the server is used when the tablet has none', async () => {
    axios.get.mockResolvedValue({ data: { currentStudy: { id: 1, name: 'Estudio 2025', year: '2025' } } });
    render(<StudyBadge />);
    expect(await screen.findByText('Estudio: Estudio 2025 (2025)')).toBeInTheDocument();
    expect(screen.queryByText('Selecciona el estudio de esta tablet')).not.toBeInTheDocument();
  });

  test('offline the selection is kept locally and the server is told later', async () => {
    Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });
    render(<StudyBadge />);
    await screen.findByText('Selecciona el estudio de esta tablet');
    fireEvent.change(screen.getByLabelText('Estudio'), { target: { value: '1' } });
    fireEvent.click(screen.getByText('Guardar estudio'));
    expect(await screen.findByText('Estudio: Estudio 2025 (2025)')).toBeInTheDocument();
    expect(axios.post).not.toHaveBeenCalled();
    expect(store.selectedStudySync).toBe(true);

    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() => expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/\/me\/study$/), { studyId: 1 }));
  });
});

describe('StudyBadge status and change', () => {
  test('shows pending tests and the connection', async () => {
    store.selectedStudy = stored(7);
    store.completedTests = [[{}, {}], [{}, {}]];
    render(<StudyBadge />);
    expect(await screen.findByText('2 pendientes · En línea')).toBeInTheDocument();
    await act(async () => {
      Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });
      window.dispatchEvent(new Event('offline'));
    });
    expect(await screen.findByText('2 pendientes · Sin conexión')).toBeInTheDocument();
  });

  test('changing the study with pending tests asks for confirmation first', async () => {
    store.selectedStudy = stored(7);
    store.completedTests = [[{}, {}], [{}, {}], [{}, {}]];
    Swal.fire.mockResolvedValue({ isConfirmed: false });
    render(<StudyBadge />);
    fireEvent.click(await screen.findByText('Cambiar'));
    await waitFor(() => expect(Swal.fire).toHaveBeenCalled());
    expect(Swal.fire.mock.calls[0][0].text).toBe(
      'Tienes 3 tests sin enviar; se enviarán al estudio seleccionado al momento de enviar.'
    );
    expect(screen.queryByText('Selecciona el estudio de esta tablet')).not.toBeInTheDocument();

    Swal.fire.mockResolvedValue({ isConfirmed: true });
    fireEvent.click(screen.getByText('Cambiar'));
    expect(await screen.findByText('Selecciona el estudio de esta tablet')).toBeInTheDocument();
  });

  test('changing without pending tests opens the selector directly', async () => {
    store.selectedStudy = stored(7);
    render(<StudyBadge />);
    fireEvent.click(await screen.findByText('Cambiar'));
    expect(await screen.findByText('Selecciona el estudio de esta tablet')).toBeInTheDocument();
    expect(Swal.fire).not.toHaveBeenCalled();
  });
});

describe('study assigned by an admin', () => {
  const assigned = { id: 1, name: 'Estudio 2025', year: '2025' };

  test('without pending tests the tablet takes it and tells the user', async () => {
    store.selectedStudy = stored(7);
    serverStudy(assigned);
    render(<StudyBadge />);
    expect(await screen.findByText('Estudio: Estudio 2025 (2025)')).toBeInTheDocument();
    expect(store.selectedStudy).toMatchObject({ userId: 7, studyId: 1 });
    expect(screen.getByRole('status')).toHaveTextContent('Tu estudio cambió a Estudio 2025 (2025).');
    expect(axios.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Entendido'));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('pending tests keep their study until they are sent', async () => {
    store.selectedStudy = stored(7);
    store.completedTests = [[{}, {}], [{}, {}]];
    serverStudy(assigned);
    render(<StudyBadge />);
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Te asignaron el estudio Estudio 2025 (2025). Se aplicará cuando envíes tus tests pendientes.'
    );
    expect(store.selectedStudy.studyId).toBe(2);

    store.completedTests = [];
    await act(async () => {
      window.dispatchEvent(new Event('selb:pending-changed'));
    });
    expect(await screen.findByText('Estudio: Estudio 2025 (2025)')).toBeInTheDocument();
    expect(store.selectedStudy.studyId).toBe(1);
  });

  test('a local choice the server does not know yet is not overwritten', async () => {
    store.selectedStudy = stored(7);
    store.selectedStudySync = true;
    axios.post.mockRejectedValue(new Error('network'));
    serverStudy(assigned);
    render(<StudyBadge />);
    expect(await screen.findByText('Estudio: Estudio 2026 (2026)')).toBeInTheDocument();
    await act(async () => {});
    expect(store.selectedStudy.studyId).toBe(2);
  });

  test('an expired session or an answer without study changes nothing', async () => {
    store.selectedStudy = stored(7);
    global.fetch = jest.fn(async () => ({ ok: false, status: 401, json: async () => ({}) }));
    render(<StudyBadge />);
    expect(await screen.findByText('Estudio: Estudio 2026 (2026)')).toBeInTheDocument();
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    expect(store.selectedStudy.studyId).toBe(2);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
