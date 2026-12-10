import { useEffect, useRef } from 'react';
import { get } from 'idb-keyval';
import Swal from 'sweetalert2';
import { countPending, describeResult, hasSession, sendPending } from '../services/pendingTests';
import { readSelectedStudy } from '../services/studySelection';

export const CHECK_INTERVAL_MS = 5 * 60 * 1000;
export const SNOOZE_MS = 15 * 60 * 1000;

// Every few minutes, when the connection returns and on load: if tests are
// waiting and there is connection and session, ask whether to send them. It
// never sends without the user's click (estudio-y-avisos S4).
export default function PendingSendPrompt() {
  const snoozedUntil = useRef(0);
  const asking = useRef(false);

  useEffect(() => {
    let active = true;

    async function check() {
      if (!active || asking.current) return;
      if (Date.now() < snoozedUntil.current) return;
      if (!navigator.onLine || !hasSession()) return;
      if (Swal.isVisible()) return;

      asking.current = true;
      try {
        const count = await countPending();
        if (count === 0) return;
        const user = await get('userData');
        const study = await readSelectedStudy(user && user.id);
        if (!study || !active) return;

        const answer = await Swal.fire({
          icon: 'question',
          title: 'Tests sin enviar',
          text: `Tienes ${count} ${count === 1 ? 'test sin enviar' : 'tests sin enviar'} al estudio ${study.name}. Hay conexión. ¿Enviarlos ahora?`,
          showCancelButton: true,
          confirmButtonText: 'Enviar ahora',
          cancelButtonText: 'Más tarde',
        });

        if (!answer.isConfirmed) {
          snoozedUntil.current = Date.now() + SNOOZE_MS;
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
      window.removeEventListener('online', check);
    };
  }, []);

  return null;
}
