import React, { useMemo, useState } from 'react'
import Dropdown from 'react-bootstrap/Dropdown'
import UserStudySelect from '../UserStudySelect'
import { USER_TABS, filterUsers, personName, roleLabel } from '../../services/adminPanel'
import { usesEvaluationApp } from '../../services/currentUser'
import { DrawerActions, Field } from './AdminDrawer'

// 'fixed' keeps the menu visible outside the scrollable table.
const MENU_POPPER = { strategy: 'fixed' }

function UserMenu({ user, onResetPassword, onShowTests, onToggleActive }) {
  const inactive = user.active === false

  return (
    <Dropdown align="end">
      <Dropdown.Toggle
        bsPrefix="admin-more"
        variant="outline-primary"
        aria-label={`Más acciones para ${personName(user)}`}
      >
        ···
      </Dropdown.Toggle>
      <Dropdown.Menu className="admin-menu" popperConfig={MENU_POPPER}>
        <Dropdown.Item as="button" type="button" onClick={() => onResetPassword(user)}>
          Restablecer contraseña
        </Dropdown.Item>
        {usesEvaluationApp(user.role) ? (
          <Dropdown.Item as="button" type="button" onClick={() => onShowTests(user)}>
            Ver sus tests
          </Dropdown.Item>
        ) : null}
        <Dropdown.Divider />
        <Dropdown.Item
          as="button"
          type="button"
          className={inactive ? '' : 'is-danger'}
          onClick={() => onToggleActive(user)}
        >
          {inactive ? 'Activar cuenta' : 'Desactivar cuenta'}
        </Dropdown.Item>
      </Dropdown.Menu>
    </Dropdown>
  )
}

export default function UsersSection({
  users,
  studies,
  isLoading,
  onCreate,
  onEdit,
  onAssignStudy,
  onResetPassword,
  onShowTests,
  onToggleActive,
}) {
  const [tab, setTab] = useState('team')
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')

  const visible = useMemo(
    () => filterUsers(users, { tab, status, search }),
    [users, tab, status, search]
  )
  const showStudy = tab === 'team' || tab === 'all'

  return (
    <div className="admin-section">
      <header className="admin-section__header">
        <h1>Usuarios</h1>
        <button type="button" className="btn btn-primary" onClick={onCreate}>
          Crear usuario
        </button>
      </header>

      <div className="admin-toolbar">
        <input
          type="search"
          className="form-control"
          aria-label="Buscar usuarios"
          placeholder="Buscar por nombre, correo o RUT"
          value={search}
          onChange={event => setSearch(event.target.value)}
        />
        <div className="admin-tabs" role="group" aria-label="Tipo de cuenta">
          {USER_TABS.map(item => (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.id === tab}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <select
          className="form-select"
          aria-label="Estado de la cuenta"
          value={status}
          onChange={event => setStatus(event.target.value)}
        >
          <option value="all">Todos los estados</option>
          <option value="active">Activas</option>
          <option value="inactive">Inactivas</option>
        </select>
      </div>

      {isLoading ? (
        <p className="admin-muted">Cargando usuarios…</p>
      ) : (
        <>
          <div className="table-responsive">
            <table className="table admin-table">
              <thead>
                <tr>
                  <th>Persona</th>
                  <th>RUT</th>
                  <th>Rol</th>
                  {showStudy ? <th className="admin-col-study">Estudio</th> : null}
                  <th>Estado</th>
                  <th>
                    <span className="visually-hidden">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map(user => (
                  <tr key={user.id}>
                    <td>
                      <strong>{personName(user)}</strong>
                      <small>{user.email}</small>
                    </td>
                    <td className="text-nowrap">{user.rut || '-'}</td>
                    <td>{roleLabel(user.role)}</td>
                    {showStudy ? (
                      <td>
                        <UserStudySelect user={user} studies={studies} onAssign={onAssignStudy} />
                      </td>
                    ) : null}
                    <td>
                      <span className={`admin-status ${user.active === false ? 'is-off' : ''}`}>
                        {user.active === false ? 'Inactiva' : 'Activa'}
                      </span>
                    </td>
                    <td>
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          aria-label={`Editar a ${personName(user)}`}
                          onClick={() => onEdit(user)}
                        >
                          Editar
                        </button>
                        <UserMenu
                          user={user}
                          onResetPassword={onResetPassword}
                          onShowTests={onShowTests}
                          onToggleActive={onToggleActive}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="admin-muted" role="status">
            {visible.length === 0
              ? 'No hay cuentas con estos filtros.'
              : `${visible.length} ${visible.length === 1 ? 'cuenta' : 'cuentas'}.`}
          </p>
        </>
      )}
    </div>
  )
}

export function UserForm({ form, roles, isEditing, onChange, onSubmit, onClose }) {
  const set = field => event => onChange(field, event.target.value)

  return (
    <form className="admin-form" onSubmit={onSubmit}>
      <Field label="Nombre">
        <input className="form-control" required maxLength="45" value={form.name} onChange={set('name')} />
      </Field>
      <Field label="Apellido (opcional)">
        <input className="form-control" maxLength="45" value={form.surname} onChange={set('surname')} />
      </Field>
      <Field label="Correo" className="is-wide">
        <input
          className="form-control"
          type="email"
          required
          maxLength="100"
          autoComplete="off"
          value={form.email}
          onChange={set('email')}
        />
      </Field>
      <Field
        label={isEditing ? 'Nueva contraseña (opcional)' : 'Contraseña temporal'}
        hint="Mínimo 6 caracteres. La persona deberá crear una propia al entrar."
        className="is-wide"
      >
        <input
          className="form-control"
          type="password"
          required={!isEditing}
          minLength="6"
          autoComplete="new-password"
          value={form.password}
          onChange={set('password')}
        />
      </Field>
      <Field label="Rol">
        <select className="form-select" value={form.role} onChange={set('role')}>
          {roles.map(role => (
            <option key={role} value={role}>
              {roleLabel(role)}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Género">
        <select className="form-select" value={form.gender} onChange={set('gender')}>
          <option value="">Sin indicar</option>
          <option value="F">Femenino</option>
          <option value="M">Masculino</option>
        </select>
      </Field>
      <Field label="RUT (opcional)" hint="Sin puntos y con guion." className="is-wide">
        <input className="form-control" value={form.rut} onChange={set('rut')} />
      </Field>
      <Field label="Enlace a una foto (opcional)" className="is-wide">
        <input className="form-control" value={form.picture} onChange={set('picture')} />
      </Field>
      <DrawerActions submitLabel={isEditing ? 'Guardar cambios' : 'Crear usuario'} onClose={onClose} />
    </form>
  )
}
