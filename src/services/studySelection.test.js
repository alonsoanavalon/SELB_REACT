import axios from 'axios';
import { get, set } from 'idb-keyval';
import {
  SELECTED_STUDY_KEY,
  STUDY_SYNC_KEY,
  loadActiveStudies,
  readSelectedStudy,
  reconcileWithServer,
  saveSelectedStudy,
  syncSelectedStudy,
} from './studySelection';

jest.mock('idb-keyval', () => ({ get: jest.fn(), set: jest.fn() }));
jest.mock('axios');

let store;

beforeEach(() => {
  store = {};
  get.mockImplementation(async (key) => store[key]);
  set.mockImplementation(async (key, value) => {
    store[key] = value;
  });
  axios.get.mockReset();
  axios.post.mockReset();
});

const study = { id: 2, name: 'Estudio 2026', year: '2026', active: '1' };

describe('selected study of the tablet', () => {
  test('is read only for the user who selected it', async () => {
    expect(await readSelectedStudy(7)).toBeNull();
    store[SELECTED_STUDY_KEY] = { userId: 7, studyId: 2, name: 'Estudio 2026', year: '2026', savedAt: 'x' };
    expect(await readSelectedStudy(7)).toMatchObject({ studyId: 2, name: 'Estudio 2026' });
    expect(await readSelectedStudy(8)).toBeNull();
  });

  test('saving stores the study with the user and a timestamp', async () => {
    await saveSelectedStudy(7, study);
    expect(store[SELECTED_STUDY_KEY]).toMatchObject({ userId: 7, studyId: 2, name: 'Estudio 2026', year: '2026' });
    expect(typeof store[SELECTED_STUDY_KEY].savedAt).toBe('string');
  });
});

describe('server record of the selection', () => {
  test('is posted to /me/study and the pending flag is cleared', async () => {
    store[SELECTED_STUDY_KEY] = { userId: 7, studyId: 2, name: 'n', year: 'y', savedAt: 'x' };
    store[STUDY_SYNC_KEY] = true;
    axios.post.mockResolvedValue({ data: { changed: true } });
    expect(await syncSelectedStudy({ online: true })).toEqual({ synced: true });
    expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/\/me\/study$/), { studyId: 2 });
    expect(store[STUDY_SYNC_KEY]).toBe(false);
  });

  test('offline or failing keeps the local selection and retries later', async () => {
    store[SELECTED_STUDY_KEY] = { userId: 7, studyId: 2, name: 'n', year: 'y', savedAt: 'x' };
    store[STUDY_SYNC_KEY] = true;
    expect(await syncSelectedStudy({ online: false })).toEqual({ synced: false });
    expect(axios.post).not.toHaveBeenCalled();
    axios.post.mockRejectedValue(new Error('network'));
    expect(await syncSelectedStudy({ online: true })).toEqual({ synced: false });
    expect(store[STUDY_SYNC_KEY]).toBe(true);
    expect(store[SELECTED_STUDY_KEY].studyId).toBe(2);
  });

  test('nothing is posted when there is no pending sync', async () => {
    store[SELECTED_STUDY_KEY] = { userId: 7, studyId: 2, name: 'n', year: 'y', savedAt: 'x' };
    expect(await syncSelectedStudy({ online: true })).toEqual({ synced: false });
    expect(axios.post).not.toHaveBeenCalled();
  });
});

describe('reconciling with GET /me', () => {
  test('the server study is used when the tablet has none', async () => {
    axios.get.mockResolvedValue({ data: { currentStudy: { id: 5, name: 'Servidor', year: '2025' } } });
    const result = await reconcileWithServer(7, { online: true });
    expect(result).toMatchObject({ userId: 7, studyId: 5, name: 'Servidor', year: '2025' });
    expect(store[SELECTED_STUDY_KEY].studyId).toBe(5);
  });

  test('the local study wins when it exists', async () => {
    store[SELECTED_STUDY_KEY] = { userId: 7, studyId: 2, name: 'Local', year: '2026', savedAt: 'x' };
    axios.get.mockResolvedValue({ data: { currentStudy: { id: 5, name: 'Servidor', year: '2025' } } });
    expect((await reconcileWithServer(7, { online: true })).studyId).toBe(2);
  });

  test('offline, failing or without server study keeps nothing', async () => {
    expect(await reconcileWithServer(7, { online: false })).toBeNull();
    axios.get.mockRejectedValue(new Error('x'));
    expect(await reconcileWithServer(7, { online: true })).toBeNull();
    axios.get.mockResolvedValue({ data: { currentStudy: null } });
    expect(await reconcileWithServer(7, { online: true })).toBeNull();
    expect(store[SELECTED_STUDY_KEY]).toBeUndefined();
  });
});

describe('active studies', () => {
  test('come from the local catalog and are fetched when it is empty', async () => {
    store['studies/active'] = [study];
    expect(await loadActiveStudies({ online: true })).toEqual([study]);
    expect(axios.get).not.toHaveBeenCalled();

    store['studies/active'] = undefined;
    axios.get.mockResolvedValue({ data: [study] });
    expect(await loadActiveStudies({ online: true })).toEqual([study]);
    expect(store['studies/active']).toEqual([study]);
    expect(await loadActiveStudies({ online: false })).toEqual([study]);
  });

  test('offline without a catalog is an empty list', async () => {
    expect(await loadActiveStudies({ online: false })).toEqual([]);
  });
});
