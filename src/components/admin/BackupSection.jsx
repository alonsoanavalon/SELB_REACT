import React from 'react'
import { Field } from './AdminDrawer'

export default function BackupSection({
  studies,
  studyId,
  fileName,
  rows,
  errors,
  isSubmitting,
  onStudyChange,
  onFile,
  onSubmit,
}) {
  return (
    <div className="admin-section">
      <header className="admin-section__header">
        <div>
          <h1>Respaldo administrativo</h1>
          <p>
            Carga el respaldo que descargaste de una tablet, revisa sus tests y guárdalos en un
            estudio.
          </p>
        </div>
      </header>

      <div className="admin-form admin-form--inline">
        <Field label="Estudio de destino">
          <select
            className="form-select"
            value={studyId}
            onChange={event => onStudyChange(event.target.value)}
          >
            <option value="">Elige un estudio</option>
            {studies.map(study => (
              <option key={study.id} value={study.id}>
                {study.name} ({study.year})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Archivo de respaldo" hint={fileName ? `Archivo cargado: ${fileName}` : undefined}>
          <input
            className="form-control"
            type="file"
            accept="application/json,.json"
            onChange={onFile}
          />
        </Field>
      </div>

      {errors.length > 0 ? (
        <div className="alert alert-warning">
          <strong>El respaldo tiene problemas</strong>
          <ul>
            {errors.slice(0, 10).map(error => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {rows.length > 0 ? (
        <>
          <div className="table-responsive">
            <table className="table admin-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Test</th>
                  <th>Evaluador</th>
                  <th>Alumno</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={`${row.instrumentId}-${row.studentId}-${index}`}>
                    <td>{index + 1}</td>
                    <td>
                      <strong>{row.instrumentName}</strong>
                    </td>
                    <td>{row.evaluatorName}</td>
                    <td>{row.studentName}</td>
                    <td>{row.testDate || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" className="btn btn-primary" onClick={onSubmit} disabled={isSubmitting}>
            {isSubmitting ? 'Guardando…' : 'Guardar en el estudio'}
          </button>
        </>
      ) : null}
    </div>
  )
}
