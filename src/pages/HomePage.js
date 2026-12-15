import React, { useEffect, useState } from 'react';
import { get, set } from 'idb-keyval';
import Swal from 'sweetalert2';
import DashboardHome from '../components/DashboardHome';
import { DASHBOARD_SUMMARY_KEY } from '../services/dashboardSummary';
import { PENDING_CHANGED_EVENT, countPending, describeResult, sendPending } from '../services/pendingTests';
import { OPEN_STUDY_SELECTOR_EVENT, readSelectedStudy } from '../services/studySelection';

const CATALOG_KEYS = ['schools', 'courses', 'students', 'instruments'];

function findStudentName(students, studentId) {
  const student = students.find(
    (candidate) => String(candidate.studentId) === String(studentId)
  );
  return student ? `${student.name} ${student.surname}` : '';
}

function findInstrumentName(instruments, instrumentId) {
  const instrument = instruments.find(
    (candidate) => Number(candidate.id) === Number(instrumentId)
  );
  return instrument ? instrument.name : '';
}

function buildRecentActivity(tests, students, instruments) {
  return tests
    .slice(-10)
    .reverse()
    .map((test) => {
      const info = Array.isArray(test) ? test[0] : null;
      if (!info) return null;
      return {
        studentName: findStudentName(students, info.student_id),
        instrumentName: findInstrumentName(instruments, info.instrument),
        date: info.date,
      };
    })
    .filter(Boolean);
}

export default function HomePage() {
  const [username, setUsername] = useState('');
  const [pendingTests, setPendingTests] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [remoteSummary, setRemoteSummary] = useState(null);
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      const [user, pendingValue, backupValue, studentsValue, instrumentsValue, summary] =
        await Promise.all([
          get('userData'),
          get('completedTests'),
          get('backupTest'),
          get('students'),
          get('instruments'),
          get(DASHBOARD_SUMMARY_KEY),
        ]);

      const pending = Array.isArray(pendingValue) ? pendingValue : [];
      let backup = Array.isArray(backupValue) ? backupValue : null;

      if (backup === null || backup.length === 0) {
        backup = pending;
        await set('backupTest', pending);
      } else if (pending.length > backup.length) {
        backup = pending;
        await set('backupTest', pending);
      }

      if (!active) return;

      setUsername(user?.name || '');
      setPendingTests(pending);
      setRemoteSummary(summary || null);
      setRecentActivity(
        buildRecentActivity(
          backup,
          Array.isArray(studentsValue) ? studentsValue : [],
          Array.isArray(instrumentsValue) ? instrumentsValue : []
        )
      );
    }

    loadDashboard();

    CATALOG_KEYS.forEach((key) => {
      get(key).then((value) => {
        if (value !== undefined) {
          window.localStorage.setItem(key, JSON.stringify(value));
        }
      });
    });

    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    const handleSummary = (event) => setRemoteSummary(event.detail);

    const handlePendingChanged = async () => {
      const remaining = await get('completedTests');
      if (active) setPendingTests(Array.isArray(remaining) ? remaining : []);
    };

    window.addEventListener(PENDING_CHANGED_EVENT, handlePendingChanged);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('selb:dashboard-summary', handleSummary);

    return () => {
      active = false;
      window.removeEventListener(PENDING_CHANGED_EVENT, handlePendingChanged);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('selb:dashboard-summary', handleSummary);
    };
  }, []);

  async function sendNewInstrument() {
    const total = await countPending();
    if (total === 0) return;

    // The study is the one stored on the tablet; without it the selector opens.
    const user = await get('userData');
    const study = await readSelectedStudy(user && user.id);
    if (!study) {
      window.dispatchEvent(new Event(OPEN_STUDY_SELECTOR_EVENT));
      return;
    }

    const confirmation = await Swal.fire({
      icon: 'question',
      title: '¿Deseas enviar los test?',
      text: `Se enviarán ${total} ${total === 1 ? 'test' : 'tests'} al estudio ${study.name} (${study.year}).`,
      showCancelButton: true,
      cancelButtonText: 'Cancelar',
      cancelButtonColor: '#cc4846',
      confirmButtonColor: '#1674d8',
      confirmButtonText: 'Enviar ahora',
      allowOutsideClick: false,
      showLoaderOnConfirm: true,
      preConfirm: () => sendPending(),
    });

    if (!confirmation.isConfirmed || !confirmation.value) return;

    const result = confirmation.value;
    const { icon, title, text } = describeResult(result);
    await Swal.fire({
      icon,
      title,
      html: `${text}<p>Las evaluaciones registradas a tu nombre corresponden al evaluador original, no necesariamente al último envío.</p><p>En caso de inconsistencias, descarga tu <a href="/respaldo">respaldo</a> y comunícate con el administrador.</p>`,
      confirmButtonColor: '#E6BB34',
      confirmButtonText: 'Finalizar',
    });

    const remaining = await get('completedTests');
    setPendingTests(Array.isArray(remaining) ? remaining : []);
  }

  return (
    <DashboardHome
      username={username}
      pendingTests={pendingTests}
      recentActivity={recentActivity}
      remoteSummary={remoteSummary}
      online={online}
      onSend={sendNewInstrument}
    />
  );
}
