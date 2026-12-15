import React from 'react'
import { formatDay, formatMomentEnd } from '../../services/adminPanel'
import { DrawerActions, Field } from './AdminDrawer'

function MomentsTable({ moments, onEdit }) {
  if (moments.length === 0) {
    return <p className="admin-muted">Este estudio aún no tiene momentos.</p>
  }

  return (
    <div className="table-responsive">
      <table className="table admin-table">
        <thead>
          <tr>
            <th>Momento</th>
            <th>Inicio</th>
            <th>Término</th>
            <th>Estado</th>
            <th>
              <span className="visually-hidden">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {moments.map(moment => (
            <tr key={moment.id}>
              <td>
                <strong>Momento {moment.number}</strong>
              </td>
              <td>{formatDay(moment.begin)}</td>
              <td>{formatMomentEnd(moment.until)}</td>
              <td>
                <span className={`admin-status ${moment.status === 'Vigente' ? '' : 'is-off'}`}>
                  {moment.status}
                </span>
              </td>
              <td>
                <div className="admin-row-actions">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    aria-label={`Editar fechas del momento ${moment.number}`}
                    onClick={() => onEdit(moment)}
                  >
                    Editar fechas
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function StudiesSection({
  studies,
  selectedStudyId,
  moments,
  isLoadingStudies,
  isLoadingMoments,
  onSelect,
  onCreate,
  onEdit,
  onOpenMoment,
  onEditMoment,
}) {
  return (
    <div className="admin-section">
      <header className="admin-section__header">
        <h1>Estudios y momentos</h1>
        <button type="button" className="btn btn-primary" onClick={onCreate}>
          Crear estudio
        </button>
      </header>

      {isLoadingStudies ? <p className="admin-muted">Cargando estudios…</p> : null}
      {!isLoadingStudies && studies.length === 0 ? (
        <p className="admin-muted">Aún no hay estudios. Crea el primero.</p>
      ) : null}

      {studies.map(study => {
        const isOpen = study.id === selectedStudyId
        const isActive = String(study.active) === '1'

        return (
          <section key={study.id} className="admin-study" aria-label={study.name}>
            <div className="admin-study__header">
              <h2>{study.name}</h2>
              <span className="admin-muted">{study.year}</span>
              <span className={`admin-status ${isActive ? '' : 'is-off'}`}>
                {isActive ? 'Activo' : 'Inactivo'}
              </span>
              <div className="admin-row-actions">
                {isOpen ? (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    disabled={isLoadingMoments}
                    onClick={onOpenMoment}
                  >
                    Abrir momento
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    aria-label={`Ver momentos de ${study.name}`}
                    onClick={() => onSelect(study.id)}
                  >
                    Ver momentos
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  aria-label={`Editar ${study.name}`}
                  onClick={() => onEdit(study)}
                >
                  Editar
                </button>
              </div>
            </div>
            {isOpen && isLoadingMoments ? <p className="admin-muted">Cargando momentos…</p> : null}
            {isOpen && !isLoadingMoments ? (
              <MomentsTable moments={moments} onEdit={onEditMoment} />
            ) : null}
          </section>
        )
      })}
    </div>
  )
}

export function StudyForm({ form, isEditing, onChange, onSubmit, onClose }) {
  const set = field => event => onChange(field, event.target.value)

  return (
    <form className="admin-form" onSubmit={onSubmit}>
      <Field label="Nombre del estudio" className="is-wide">
        <input className="form-control" required maxLength="45" value={form.name} onChange={set('name')} />
      </Field>
      <Field label="Año">
        <input
          className="form-control"
          required
          inputMode="numeric"
          pattern="\d{4}"
          title="Cuatro dígitos, por ejemplo 2026"
          value={form.year}
          onChange={set('year')}
        />
      </Field>
      <Field label="Estado">
        <select className="form-select" value={form.active} onChange={set('active')}>
          <option value="1">Activo</option>
          <option value="0">Inactivo</option>
        </select>
      </Field>
      <DrawerActions submitLabel={isEditing ? 'Guardar cambios' : 'Crear estudio'} onClose={onClose} />
    </form>
  )
}

export function OpenMomentForm({ begin, closing, onChange, onSubmit, onClose }) {
  return (
    <form className="admin-form" onSubmit={onSubmit}>
      <Field label="Fecha de inicio" className="is-wide">
        <input
          type="date"
          className="form-control"
          required
          value={begin}
          onChange={event => onChange(event.target.value)}
        />
      </Field>
      <p className="admin-muted is-wide">
        No tendrá fecha de término: queda abierto hasta que abras el siguiente.
      </p>
      {closing ? (
        <p className="admin-notice is-wide" role="status">
          El momento {closing.number} terminará el {formatDay(closing.until)}.
        </p>
      ) : null}
      <DrawerActions submitLabel="Abrir momento" onClose={onClose} />
    </form>
  )
}

export function EditMomentForm({ form, onChange, onSubmit, onClose }) {
  return (
    <form className="admin-form" onSubmit={onSubmit}>
      <Field label="Fecha de inicio" className="is-wide">
        <input
          type="date"
          className="form-control"
          required
          value={form.begin}
          onChange={event => onChange('begin', event.target.value)}
        />
      </Field>
      <Field
        label="Fecha de término"
        hint="El 1 de enero de 2100 significa sin término."
        className="is-wide"
      >
        <input
          type="date"
          className="form-control"
          required
          min={form.begin}
          value={form.until}
          onChange={event => onChange('until', event.target.value)}
        />
      </Field>
      <DrawerActions submitLabel="Guardar cambios" onClose={onClose} />
    </form>
  )
}
