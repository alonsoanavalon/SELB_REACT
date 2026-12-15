import React, { useRef } from 'react'
import Offcanvas from 'react-bootstrap/Offcanvas'

// Side panel for every create/edit form. It closes with its buttons or Escape,
// not by tapping outside, so a half-filled form is not lost by accident.
export default function AdminDrawer({ open, title, subtitle, onClose, children }) {
  const lastContent = useRef({})
  // Keep the last form on screen while the panel slides out.
  if (open) lastContent.current = { title, subtitle, children }
  const content = lastContent.current

  return (
    <Offcanvas
      show={open}
      onHide={onClose}
      placement="end"
      backdrop="static"
      className="admin-drawer"
      backdropClassName="admin-drawer-backdrop"
      aria-labelledby="admin-drawer-title"
    >
      <div className="admin-drawer__header">
        <div>
          <h2 id="admin-drawer-title">{content.title}</h2>
          {content.subtitle ? <p>{content.subtitle}</p> : null}
        </div>
        <button type="button" className="btn-close" aria-label="Cerrar" onClick={onClose} />
      </div>
      <div className="admin-drawer__body">{content.children}</div>
    </Offcanvas>
  )
}

export function Field({ label, hint, className = '', children }) {
  return (
    <label className={`admin-field ${className}`.trim()}>
      <span>{label}</span>
      {children}
      {hint ? <small>{hint}</small> : null}
    </label>
  )
}

export function DrawerActions({ submitLabel, onClose }) {
  return (
    <div className="admin-drawer__actions">
      <button type="submit" className="btn btn-primary">
        {submitLabel}
      </button>
      <button type="button" className="btn btn-outline-primary" onClick={onClose}>
        Cancelar
      </button>
    </div>
  )
}
