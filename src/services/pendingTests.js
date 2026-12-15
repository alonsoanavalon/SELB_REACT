import { get, set } from 'idb-keyval';
import Cookies from 'universal-cookie';
import { SESSION_TOKEN_KEY, authHeaders } from './session';
import { readSelectedStudy } from './studySelection';

// Completed tests wait in IndexedDB until the server confirms them
// (estudio-y-avisos S3/S4).
export const COMPLETED_TESTS_KEY = 'completedTests';
export const BATCH_SIZE = 30;
export const PENDING_CHANGED_EVENT = 'selb:pending-changed';
// A batch that gets no answer is abandoned (tests kept) so the send lock is
// always released.
export const REQUEST_TIMEOUT_MS = 90000;

let sending = false;

const readPending = async () => {
  const tests = await get(COMPLETED_TESTS_KEY);
  return Array.isArray(tests) ? tests : [];
};

export async function countPending() {
  return (await readPending()).length;
}

// One key per pending test, to tell a newly finished test from the known ones.
export async function listPendingKeys() {
  return (await readPending()).map((test) => JSON.stringify(test));
}

export function hasSession() {
  const cookies = new Cookies();
  return Boolean(cookies.get('id') || window.localStorage.getItem(SESSION_TOKEN_KEY));
}

// Removes the confirmed tests from the stored list. The list is read again
// because a test may have been completed while the batch was travelling.
async function removeConfirmed(batch) {
  const confirmed = new Map();
  batch.forEach((test) => {
    const key = JSON.stringify(test);
    confirmed.set(key, (confirmed.get(key) || 0) + 1);
  });

  const current = await readPending();
  const kept = current.filter((test) => {
    const key = JSON.stringify(test);
    const left = confirmed.get(key) || 0;
    if (left > 0) {
      confirmed.set(key, left - 1);
      return false;
    }
    return true;
  });
  await set(COMPLETED_TESTS_KEY, kept);
  window.dispatchEvent(new Event(PENDING_CHANGED_EVENT));
  return kept.length;
}

async function postBatch(studyId, batch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(`${process.env.REACT_APP_API_URL}/newevaluation`, {
      method: 'POST',
      credentials: 'include',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ studyId, instruments: batch, acceptsPartial: true }),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

// Splits a batch into the tests the server saved and the ones it reported as
// failed (1-based failedIndexes). Returns null when the answer does not add up,
// so nothing of that batch is removed.
function confirmedPart(batch, body) {
  const created = Number(body.createdCounter) || 0;
  const updated = Number(body.updatedCounter) || 0;
  const failed = Array.isArray(body.failedIndexes) ? body.failedIndexes.map(Number) : [];
  const confirmed = batch.filter((_test, i) => !failed.includes(i + 1));
  if (created + updated !== confirmed.length) return null;
  return { confirmed, rejected: batch.length - confirmed.length, created, updated };
}

// Sends the pending tests to the study stored on the tablet, in batches of 30.
// Outcomes: sent, partial, offline, sessionExpired, error, plus empty, noStudy
// and busy. A test is removed only after the server confirms it; a test the
// server reports as failed stays on the tablet and the next batches go on.
export async function sendPending() {
  if (sending) return { status: 'busy' };
  sending = true;

  try {
    const tests = await readPending();
    if (tests.length === 0) return { status: 'empty', total: 0, sent: 0, remaining: 0 };

    const user = await get('userData');
    const study = await readSelectedStudy(user && user.id);
    if (!study) return { status: 'noStudy', total: tests.length, sent: 0, remaining: tests.length };

    if (!navigator.onLine) return { status: 'offline', total: tests.length, sent: 0, remaining: tests.length };

    const result = { total: tests.length, sent: 0, created: 0, updated: 0, rejected: 0, remaining: tests.length, study };
    const fail = (status, extra = {}) => ({ ...result, status: result.sent > 0 && status !== 'sessionExpired' ? 'partial' : status, cause: status, ...extra });

    for (let start = 0; start < tests.length; start += BATCH_SIZE) {
      const batch = tests.slice(start, start + BATCH_SIZE);
      let response;
      try {
        response = await postBatch(study.studyId, batch);
      } catch (_error) {
        return fail('offline');
      }

      if (response.status === 401) return fail('sessionExpired');

      let body = {};
      try {
        body = await response.json();
      } catch (_error) {
        body = {};
      }

      if (!response.ok) {
        return fail('error', { code: body && body.error, message: response.statusText });
      }

      const part = confirmedPart(batch, body || {});
      if (!part) return fail('error', { code: 'BATCH_NOT_CONFIRMED' });

      result.remaining = await removeConfirmed(part.confirmed);
      result.sent += part.confirmed.length;
      result.created += part.created;
      result.updated += part.updated;
      result.rejected += part.rejected;
    }

    if (result.rejected > 0) return fail('error', { code: 'TESTS_REJECTED' });
    return { ...result, status: 'sent' };
  } finally {
    sending = false;
  }
}

const plural = (n, one, many) => (n === 1 ? one : many);

const rejectedText = (n) =>
  `${n} ${plural(n, 'test no se pudo guardar y sigue', 'tests no se pudieron guardar y siguen')} en la tablet. Descarga tu respaldo y comunícate con el administrador.`;

// Texts for SweetAlert2 (Spanish, Chile).
export function describeResult(result) {
  if (result.cause === 'error' && result.code === 'TESTS_REJECTED') {
    return {
      icon: 'warning',
      title: result.sent > 0 ? `Se enviaron ${result.sent} de ${result.total} tests` : 'No se pudieron guardar los tests',
      text: rejectedText(result.rejected),
    };
  }
  switch (result.status) {
    case 'sent':
      return {
        icon: 'success',
        title: `Se enviaron ${result.sent} ${plural(result.sent, 'test', 'tests')}: ${result.created} ${plural(result.created, 'nuevo', 'nuevos')}, ${result.updated} ${plural(result.updated, 'actualizado', 'actualizados')}`,
        text: '',
      };
    case 'partial':
      return {
        icon: 'warning',
        title: `Se enviaron ${result.sent} de ${result.total} tests`,
        text: `Quedan ${result.remaining} ${plural(result.remaining, 'test pendiente', 'tests pendientes')} en la tablet. Puedes volver a intentarlo.`,
      };
    case 'offline':
      return {
        icon: 'info',
        title: 'Sin conexión',
        text: 'Tus tests siguen guardados en la tablet y se podrán enviar cuando vuelva la conexión.',
      };
    case 'sessionExpired':
      return {
        icon: 'warning',
        title: 'Tu sesión expiró',
        text: 'Inicia sesión para enviar tus tests; siguen guardados en la tablet.',
      };
    case 'noStudy':
      return {
        icon: 'info',
        title: 'Falta el estudio',
        text: 'Selecciona el estudio de esta tablet para enviar tus tests.',
      };
    case 'empty':
      return { icon: 'info', title: 'No hay tests pendientes', text: '' };
    case 'busy':
      return { icon: 'info', title: 'Ya hay un envío en curso', text: 'Espera a que termine.' };
    default:
      return {
        icon: 'error',
        title: 'No se pudieron enviar los tests',
        text:
          result.code === 'STUDY_NOT_FOUND' || result.code === 'STUDY_REQUIRED'
            ? 'El estudio seleccionado ya no está activo. Cambia el estudio e inténtalo de nuevo; tus tests siguen guardados.'
            : 'Tus tests siguen guardados en la tablet. Inténtalo de nuevo; si persiste, descarga tu respaldo y comunícate con el administrador.',
      };
  }
}
