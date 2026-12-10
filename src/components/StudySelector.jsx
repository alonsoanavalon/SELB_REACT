import React, { useState } from 'react';

// Selector of the study of the tablet. `blocking` hides the cancel action: the
// evaluation app does not take tests without a study (estudio-y-avisos S2).
export default function StudySelector({ studies = [], current, blocking = false, onSelect, onCancel }) {
  const [value, setValue] = useState(current && current.studyId ? String(current.studyId) : '');
  const chosen = studies.find((study) => String(study.id) === value);

  return (
    <div className="study-selector__backdrop" role="dialog" aria-modal="true" aria-labelledby="study-selector-title">
      <div className="study-selector">
        <h2 id="study-selector-title" className="study-selector__title">
          Selecciona el estudio de esta tablet
        </h2>
        {studies.length === 0 ? (
          <p className="study-selector__empty">
            No hay estudios activos disponibles. Conéctate a internet para cargarlos.
          </p>
        ) : (
          <label className="study-selector__field">
            <span>Estudio</span>
            <select value={value} onChange={(event) => setValue(event.target.value)}>
              <option value="">Selecciona un estudio</option>
              {studies.map((study) => (
                <option key={study.id} value={String(study.id)}>
                  {study.name} ({study.year})
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="study-selector__actions">
          {!blocking && (
            <button type="button" className="btn btn-outline-secondary" onClick={onCancel}>
              Cancelar
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary"
            disabled={!chosen}
            onClick={() => chosen && onSelect(chosen)}
          >
            Guardar estudio
          </button>
        </div>
      </div>
    </div>
  );
}
