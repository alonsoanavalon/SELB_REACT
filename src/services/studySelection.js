import axios from 'axios';
import { get, set } from 'idb-keyval';

// Study the tablet works with (estudio-y-avisos S2). It is kept in IndexedDB
// next to the pending tests and belongs to the user who selected it.
export const SELECTED_STUDY_KEY = 'selectedStudy';
// true while the server has not yet been told about the latest local selection.
export const STUDY_SYNC_KEY = 'selectedStudySync';
export const STUDY_CHANGED_EVENT = 'selb:study-changed';
export const OPEN_STUDY_SELECTOR_EVENT = 'selb:open-study-selector';

const apiUrl = (path) => `${process.env.REACT_APP_API_URL}${path}`;

export async function readSelectedStudy(userId) {
  const stored = await get(SELECTED_STUDY_KEY);
  if (!stored || userId === undefined || userId === null) return null;
  if (String(stored.userId) !== String(userId) || !stored.studyId) return null;
  return stored;
}

export async function saveSelectedStudy(userId, study, { pendingSync = false } = {}) {
  const record = {
    userId,
    studyId: Number(study.id),
    name: study.name,
    year: study.year,
    savedAt: new Date().toISOString(),
  };
  await set(SELECTED_STUDY_KEY, record);
  await set(STUDY_SYNC_KEY, pendingSync);
  window.dispatchEvent(new Event(STUDY_CHANGED_EVENT));
  return record;
}

// Tells the server about the local selection (POST /me/study) when it is
// pending. Offline or on any error the local study is kept and it retries later.
export async function syncSelectedStudy({ online }) {
  if (!online) return { synced: false };
  const [stored, pending] = await Promise.all([get(SELECTED_STUDY_KEY), get(STUDY_SYNC_KEY)]);
  if (!pending || !stored) return { synced: false };

  try {
    await axios.post(apiUrl('/me/study'), { studyId: stored.studyId });
    await set(STUDY_SYNC_KEY, false);
    return { synced: true };
  } catch (_error) {
    return { synced: false };
  }
}

// The tablet's own study wins; the study the server knows is used only when the
// tablet has none for this user.
export async function reconcileWithServer(userId, { online }) {
  const local = await readSelectedStudy(userId);
  if (local) return local;
  if (!online) return null;

  try {
    const { data } = await axios.get(apiUrl('/me'));
    const current = data && data.currentStudy;
    if (!current || !current.id) return null;
    return await saveSelectedStudy(userId, current);
  } catch (_error) {
    return null;
  }
}

export async function loadActiveStudies({ online }) {
  const cached = await get('studies/active');
  if (Array.isArray(cached) && cached.length > 0) return cached;
  if (!online) return [];

  try {
    const { data } = await axios.get(apiUrl('/studies/active'));
    if (Array.isArray(data)) {
      await set('studies/active', data);
      return data;
    }
  } catch (_error) {
    // The selector explains that there are no studies to choose from.
  }
  return [];
}
