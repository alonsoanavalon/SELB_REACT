import React from 'react';
import { usesEvaluationApp } from '../services/currentUser';

const studyLabel = (study) => `${study.name} (${study.year})`;

// Study an account works with, editable by an admin. Only the roles that use
// the evaluation app have one.
export default function UserStudySelect({ user, studies, onAssign }) {
  if (!usesEvaluationApp(user.role)) return <span className="text-muted">-</span>;

  const name = `${user.name || ''} ${user.surname || ''}`.trim() || user.email;
  const current = user.currentStudy;
  const options = studies.filter((study) => String(study.active) === '1');
  const currentListed = !current || options.some((study) => Number(study.id) === Number(current.id));

  const handleChange = (event) => {
    const chosen = options.find((study) => String(study.id) === event.target.value);
    if (!chosen) return;
    const confirmed = window.confirm(
      `¿Asignar a ${name} el estudio ${studyLabel(chosen)}? Se avisará por correo y su tablet lo tomará cuando tenga conexión. Los tests pendientes se enviarán antes al estudio actual.`
    );
    if (confirmed) onAssign(user, Number(chosen.id));
  };

  return (
    <select
      className={`form-select form-select-sm${current ? '' : ' is-missing'}`}
      aria-label={`Estudio de ${name}`}
      value={current ? String(current.id) : ''}
      onChange={handleChange}
    >
      {!current && <option value="">Sin estudio</option>}
      {!currentListed && <option value={String(current.id)}>{studyLabel(current)}</option>}
      {options.map((study) => (
        <option key={study.id} value={String(study.id)}>
          {studyLabel(study)}
        </option>
      ))}
    </select>
  );
}
