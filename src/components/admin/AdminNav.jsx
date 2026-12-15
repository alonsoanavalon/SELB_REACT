import React from 'react'

export const ADMIN_SECTIONS = [
  {
    group: 'Equipo',
    items: [
      { id: 'users', label: 'Usuarios' },
      { id: 'assignations', label: 'Asignaciones' },
      { id: 'evaluatorTests', label: 'Tests por evaluador' },
    ],
  },
  {
    group: 'Estudios',
    items: [
      { id: 'studies', label: 'Estudios y momentos' },
      { id: 'structure', label: 'Colegios, cursos y alumnos' },
    ],
  },
  {
    group: 'Sistema',
    items: [
      { id: 'notifications', label: 'Avisos por correo' },
      { id: 'backup', label: 'Respaldo administrativo' },
    ],
  },
]

// The list is for wide screens and the select for narrow ones; CSS shows one.
export default function AdminNav({ active, onChange }) {
  return (
    <>
      <nav className="admin-nav" aria-label="Secciones de administración">
        {ADMIN_SECTIONS.map(({ group, items }) => (
          <div key={group} className="admin-nav__group">
            <p>{group}</p>
            {items.map(item => (
              <button
                key={item.id}
                type="button"
                className={item.id === active ? 'is-active' : ''}
                aria-current={item.id === active ? 'page' : undefined}
                onClick={() => onChange(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        ))}
      </nav>

      <label className="admin-nav-select admin-field">
        <span>Sección</span>
        <select className="form-select" value={active} onChange={event => onChange(event.target.value)}>
          {ADMIN_SECTIONS.map(({ group, items }) => (
            <optgroup key={group} label={group}>
              {items.map(item => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
    </>
  )
}
