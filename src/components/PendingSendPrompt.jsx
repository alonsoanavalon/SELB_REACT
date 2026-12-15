import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { get } from 'idb-keyval';
import Swal from 'sweetalert2';
import { describeResult, hasSession, listPendingKeys, sendPending } from '../services/pendingTests';
import { readSelectedStudy } from '../services/studySelection';

export const CHECK_INTERVAL_MS = 5 * 60 * 1000;
export const SNOOZE_MS = 15 * 60 * 1000;
// The "test saved" message may still be closing when the home screen opens.
const OPEN_DIALOG_RETRY_MS = 1000;
const OPEN_DIALOG_RETRIES = 5;

// Asks whether to send the waiting tests, only on the home screen so it never
// interrupts a test: on arriving there (a finished test returns to it), when
// the connection returns and every few minutes. It never sends without the
// user's click (estudio-y-avisos S4).
export default function PendingSendPrompt() {
  const atHome = useLocation().pathname === '/';
  // Set by "Más tarde": the known tests wait, a newly finished one does not.
  const snooze = useRef({ until: 0, keys: new Set() });
  const asking = useRef(false);

  useEffect(() => {
    if (!atHome) return undefined;

    let active = true;
    let questionOpen = false;
    let retries = OPEN_DIALOG_RETRIES;
    let retryTimer = null;

    async function check() {
      if (!active || asking.current) return;
      if (!navigator.onLine || !hasSession()) return;
      if (Swal.isVisible()) {
        if (retries > 0) {
          retries -= 1;
          clearTimeout(retryTimer);
          retryTimer = setTimeout(check, OPEN_DIALOG_RETRY_MS);
        }
        return;
      }

      asking.current = true;
      try {
        const keys = await listPendingKeys();
        const count = keys.length;
        if (count === 0) return;
        const { until, keys: snoozedKeys } = snooze.current;
        if (Date.now() < until && keys.every((key) => snoozedKeys.has(key))) return;

        const user = await get('userData');
        const study = await readSelectedStudy(user && user.id);
        if (!study || !active || Swal.isVisible()) return;

        questionOpen = true;
        const answer = await Swal.fire({
          icon: 'question',
          title: 'Tests sin enviar',
          text: `Tienes ${count} ${count === 1 ? 'test sin enviar' : 'tests sin enviar'} al estudio ${study.name}. Hay conexión. ¿Enviarlos ahora?`,
          showCancelButton: true,
          confirmButtonText: 'Enviar ahora',
          cancelButtonText: 'Más tarde',
        });
        questionOpen = false;

        if (!answer.isConfirmed) {
          // Closed by leaving the home screen: not an answer.
          if (active) snooze.current = { until: Date.now() + SNOOZE_MS, keys: new Set(keys) };
          return;
        }

        const result = await sendPending();
        if (result.status !== 'busy') await Swal.fire(describeResult(result));
      } finally {
        asking.current = false;
      }
    }

    check();
    const timer = setInterval(check, CHECK_INTERVAL_MS);
    window.addEventListener('online', check);

    return () => {
      active = false;
      clearInterval(timer);
      clearTimeout(retryTimer);
      window.removeEventListener('online', check);
      if (questionOpen) Swal.close();
    };
  }, [atHome]);

  return null;
}
