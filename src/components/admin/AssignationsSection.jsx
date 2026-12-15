import React from 'react'
import { personName } from '../../services/adminPanel'
import { DrawerActions, Field } from './AdminDrawer'

export default function AssignationsSection({ assignations, isLoading, onCreate, onDelete }) {
  return (
    <div className="admin-section">
      <header className="admin-section__header">
        <div>
          <h1>Asignaciones</h1>
          <p>Vinculan una cuenta con un colegio o con un alumno.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onCreate}>
          Crear asignación
        </button>
      </header>

      {isLoading ? <p className="admin-muted">Cargando asignaciones…</p> : null}
      {!isLoading && assignations.length === 0 ? (
        <p className="admin-muted">Aún no hay asignaciones.</p>
      ) : null}
      {!isLoading && assignations.length > 0 ? (
        <div className="table-responsive">
          <table className="table admin-table">
            <thead>
              <tr>
                <th>Cuenta</th>
                <th>Colegio</th>
                <th>Alumno</th>
                <th>Tipo</th>
                <th>
                  <span className="visually-hidden">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {assignations.map(assignation => (
                <tr key={assignation.id}>
                  <td>
                    <strong>{assignation.user_email || `Cuenta ${assignation.user_id}`}</strong>
                  </td>
                  <td>{assignation.school_name || assignation.school_id || '-'}</td>
                  <td>
                    {assignation.student_rut ? (
                      <>
                        {assignation.student_name || '-'}
                        <small>{assignation.student_rut}</small>
                      </>
                    ) : (
                      '-'
                    )}
                  </td>
                  <td>{assignation.assignation_type_name || assignation.assignation_type_id}</td>
                  <td>
                    <div className="admin-row-actions">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        aria-label={`Eliminar la asignación de ${
                          assignation.user_email || `la cuenta ${assignation.user_id}`
                        }`}
                        onClick={() => onDelete(assignation.id)}
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  )
}

export function AssignationForm({ form, users, schools, types, onChange, onSubmit, onClose }) {
  const set = field => event => onChange(field, event.target.value)

  return (
    <form className="admin-form" onSubmit={onSubmit}>
      <Field label="Cuenta" className="is-wide">
        <select className="form-select" required value={form.user_id} onChange={set('user_id')}>
          <option value="">Elige una cuenta</option>
          {users.map(user => (
            <option key={user.id} value={user.id}>
              {personName(user)} ({user.email})
            </option>
          ))}
        </select>
      </Field>
      <p className="admin-muted is-wide">Indica un colegio, un alumno o ambos.</p>
      <Field label="Colegio" className="is-wide">
        <select className="form-select" value={form.school_id} onChange={set('school_id')}>
          <option value="">Sin colegio</option>
          {schools.map(school => (
            <option key={school.id} value={school.id}>
              {school.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="RUT del alumno" className="is-wide">
        <input
          className="form-control"
          maxLength="15"
          required={!form.school_id}
          value={form.student_rut}
          onChange={set('student_rut')}
        />
      </Field>
      <Field
        label="Número del tipo de asignación"
        hint={
          types.length > 0
            ? `En uso: ${types.map(type => `${type.id} es ${type.name}`).join(', ')}.`
            : undefined
        }
        className="is-wide"
      >
        <input
          className="form-control"
          required
          inputMode="numeric"
          value={form.assignation_type_id}
          onChange={set('assignation_type_id')}
        />
      </Field>
      <DrawerActions submitLabel="Crear asignación" onClose={onClose} />
    </form>
  )
}
