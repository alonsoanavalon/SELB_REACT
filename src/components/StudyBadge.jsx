import React, { useCallback, useEffect, useRef, useState } from 'react';
import { get } from 'idb-keyval';
import Swal from 'sweetalert2';
import StudySelector from './StudySelector';
import { PENDING_CHANGED_EVENT, countPending } from '../services/pendingTests';
import {
  OPEN_STUDY_SELECTOR_EVENT,
  STUDY_CHANGED_EVENT,
  checkAssignedStudy,
  loadActiveStudies,
  reconcileWithServer,
  readSelectedStudy,
  saveSelectedStudy,
  syncSelectedStudy,
} from '../services/studySelection';

const PENDING_REFRESH_MS = 10000;
const ASSIGNED_STUDY_CHECK_MS = 5 * 60 * 1000;

const studyLabel = (study) => `${study.name} (${study.year})`;

// Header badge of the evaluation app: study of the tablet, pending tests and
// connection. It also holds the study gate: without a study of this user it
// shows a blocking selector (estudio-y-avisos S2).
export default function StudyBadge() {
  const [userId, setUserId] = useState(null);
  const [study, setStudy] = useState(null);
  const [ready, setReady] = useState(false);
  const [studies, setStudies] = useState([]);
  const [selecting, setSelecting] = useState(false);
  const [pending, setPending] = useState(0);
  const [online, setOnline] = useState(navigator.onLine);
  const [notice, setNotice] = useState(null);
  const userRef = useRef(null);

  const refreshPending = useCallback(async () => {
    setPending(await countPending());
  }, []);

  // The latest choice goes to the server first; then an assignment made by an
  // admin is taken, unless there are tests waiting to be sent.
  const syncStudy = useCallback(async () => {
    if (!userRef.current) return;
    const online = navigator.onLine;
    await syncSelectedStudy({ online });
    const result = await checkAssignedStudy(userRef.current, { online, countPending });
    if (!result) return;
    if (result.status === 'applied') setStudy(result.study);
    setNotice(result);
  }, []);

  const openSelector = useCallback(async () => {
    setStudies(await loadActiveStudies({ online: navigator.onLine }));
    setSelecting(true);
  }, []);

  useEffect(() => {
    let active = true;

    async function init() {
      const user = await get('userData');
      if (!active || !user || !user.id) return;
      userRef.current = user.id;
      setUserId(user.id);

      const local = await readSelectedStudy(user.id);
      if (local) {
        setStudy(local);
        setReady(true);
        syncStudy();
      } else {
        setReady(true);
        const fromServer = await reconcileWithServer(user.id, { online: navigator.onLine });
        if (!active) return;
        if (fromServer) {
          setStudy(fromServer);
        } else {
          setStudies(await loadActiveStudies({ online: navigator.onLine }));
          if (active) setSelecting(true);
        }
      }
      refreshPending();
    }

    init();

    const handleOnline = () => {
      setOnline(true);
      syncStudy();
      refreshPending();
    };
    const handlePendingChanged = async () => {
      refreshPending();
      if ((await countPending()) === 0) syncStudy();
    };
    const handleOffline = () => setOnline(false);
    const handleStudyChanged = async () => {
      if (userRef.current) setStudy(await readSelectedStudy(userRef.current));
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener(PENDING_CHANGED_EVENT, handlePendingChanged);
    window.addEventListener(STUDY_CHANGED_EVENT, handleStudyChanged);
    window.addEventListener(OPEN_STUDY_SELECTOR_EVENT, openSelector);
    const timer = setInterval(refreshPending, PENDING_REFRESH_MS);
    const studyTimer = setInterval(syncStudy, ASSIGNED_STUDY_CHECK_MS);

    return () => {
      active = false;
      clearInterval(timer);
      clearInterval(studyTimer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener(PENDING_CHANGED_EVENT, handlePendingChanged);
      window.removeEventListener(STUDY_CHANGED_EVENT, handleStudyChanged);
      window.removeEventListener(OPEN_STUDY_SELECTOR_EVENT, openSelector);
    };
  }, [refreshPending, openSelector, syncStudy]);

  async function handleChange() {
    const count = await countPending();
    if (count > 0) {
      const { isConfirmed } = await Swal.fire({
        icon: 'warning',
        title: 'Cambiar de estudio',
        text: `Tienes ${count} ${count === 1 ? 'test sin enviar' : 'tests sin enviar'}; se enviarán al estudio seleccionado al momento de enviar.`,
        showCancelButton: true,
        confirmButtonText: 'Cambiar',
        cancelButtonText: 'Cancelar',
      });
      if (!isConfirmed) return;
    }
    openSelector();
  }

  async function handleSelect(chosen) {
    const saved = await saveSelectedStudy(userId, chosen, { pendingSync: true });
    setStudy(saved);
    setNotice(null);
    setSelecting(false);
    syncSelectedStudy({ online: navigator.onLine });
  }

  if (!userId || !ready) return null;

  return (
    <div className="study-badge">
      {study ? (
        <span className="study-badge__name">{`Estudio: ${studyLabel(study)}`}</span>
      ) : (
        <span className="study-badge__name study-badge__name--missing">Sin estudio</span>
      )}
      <button type="button" className="study-badge__change" onClick={handleChange}>
        Cambiar
      </button>
      <span className={`study-badge__status ${online ? 'is-online' : 'is-offline'}`}>
        {`${pending} ${pending === 1 ? 'pendiente' : 'pendientes'} · ${online ? 'En línea' : 'Sin conexión'}`}
      </span>
      {notice && (
        <div className="study-badge__notice" role="status">
          {notice.status === 'applied'
            ? `Tu estudio cambió a ${studyLabel(notice.study)}.`
            : `Te asignaron el estudio ${studyLabel(notice.study)}. Se aplicará cuando envíes tus tests pendientes.`}
          {notice.status === 'applied' && (
            <button type="button" className="study-badge__change" onClick={() => setNotice(null)}>
              Entendido
            </button>
          )}
        </div>
      )}
      {selecting && (
        <StudySelector
          studies={studies}
          current={study}
          blocking={!study}
          onSelect={handleSelect}
          onCancel={() => setSelecting(false)}
        />
      )}
    </div>
  );
}
