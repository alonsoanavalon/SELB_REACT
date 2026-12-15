import { useCallback, useEffect, useState } from 'react'
import {
  addNotificationRecipient,
  listNotificationRecipients,
  removeNotificationRecipient,
  sendNotificationTestEmail,
  setNotificationRecipientActive,
} from '../services/adminV1Api'

const EMAIL_PATTERN = /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/

const extractErrorMessage = (error, fallbackMessage) => {
  const backendMessage =
    error && error.response && error.response.data && error.response.data.error
      ? error.response.data.error.message
      : ''

  return backendMessage || fallbackMessage
}

const errorStatus = error => (error && error.response ? error.response.status : null)

function NotificationRecipientsPanel() {
  const [recipients, setRecipients] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [email, setEmail] = useState('')
  const [feedback, setFeedback] = useState({ type: '', message: '' })
  const [isBusy, setIsBusy] = useState(false)

  const load = useCallback(async () => {
    setIsLoading(true)
    setLoadError('')
    try {
      const response = await listNotificationRecipients()
      setRecipients(Array.isArray(response.data) ? response.data : [])
    } catch (error) {
      setRecipients([])
      setLoadError(extractErrorMessage(error, 'No fue posible cargar los destinatarios.'))
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const run = async (action, failureMessage) => {
    setIsBusy(true)
    setFeedback({ type: '', message: '' })
    try {
      await action()
      await load()
    } catch (error) {
      setFeedback({ type: 'danger', message: extractErrorMessage(error, failureMessage) })
    } finally {
      setIsBusy(false)
    }
  }

  const handleAdd = async event => {
    event.preventDefault()
    const value = email.trim()
    if (!EMAIL_PATTERN.test(value)) {
      setFeedback({ type: 'danger', message: 'Ingresa un correo válido.' })
      return
    }

    setIsBusy(true)
    setFeedback({ type: '', message: '' })
    try {
      await addNotificationRecipient(value)
      setEmail('')
      await load()
    } catch (error) {
      setFeedback({
        type: 'danger',
        message:
          errorStatus(error) === 409
            ? 'Ese correo ya está en la lista.'
            : extractErrorMessage(error, 'No fue posible agregar el correo.'),
      })
    } finally {
      setIsBusy(false)
    }
  }

  const handleToggle = recipient =>
    run(
      () => setNotificationRecipientActive(recipient.id, !recipient.active),
      'No fue posible cambiar el estado del destinatario.'
    )

  const handleRemove = recipient => {
    if (!window.confirm(`¿Quitar a ${recipient.email} de la lista de avisos?`)) return
    run(() => removeNotificationRecipient(recipient.id), 'No fue posible quitar el destinatario.')
  }

  const handleTest = async () => {
    setIsBusy(true)
    setFeedback({ type: '', message: '' })
    try {
      const response = await sendNotificationTestEmail()
      const result = response.data || {}
      if (result.sent) {
        setFeedback({ type: 'success', message: 'Correo de prueba enviado a los destinatarios activos.' })
      } else if (result.skipped === 'MAIL_NOT_CONFIGURED') {
        setFeedback({
          type: 'warning',
          message:
            'El envío de correos no está configurado en el servidor (faltan BREVO_API_KEY y NOTIFY_FROM_EMAIL). No se envió nada.',
        })
      } else if (result.skipped === 'NO_ACTIVE_RECIPIENTS') {
        setFeedback({ type: 'warning', message: 'No hay destinatarios activos: no se envió nada.' })
      } else {
        setFeedback({ type: 'warning', message: 'No se envió el correo de prueba.' })
      }
    } catch (_error) {
      setFeedback({
        type: 'danger',
        message: 'No se pudo enviar el correo de prueba. Revisa la configuración del servidor.',
      })
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <div className="card shadow-sm">
      <div className="card-body">
        <h5 className="card-title">Avisos por correo</h5>
        <p className="text-muted">
          Estos correos reciben un aviso cuando alguien se asigna o cambia de estudio y cuando llegan
          datos de evaluaciones (sin RUT ni resultados).
        </p>

        {feedback.message ? (
          <div className={`alert alert-${feedback.type}`} role="alert">
            {feedback.message}
          </div>
        ) : null}
        {loadError ? (
          <div className="alert alert-danger" role="alert">
            {loadError}
          </div>
        ) : null}

        <form className="row g-2 mb-3" onSubmit={handleAdd}>
          <div className="col-12 col-md-6">
            <input
              type="text"
              className="form-control"
              aria-label="Correo del destinatario"
              placeholder="correo@ejemplo.cl"
              value={email}
              onChange={event => setEmail(event.target.value)}
            />
          </div>
          <div className="col-auto">
            <button type="submit" className="btn btn-primary" disabled={isBusy}>
              Agregar
            </button>
          </div>
          <div className="col-auto">
            <button type="button" className="btn btn-outline-secondary" onClick={handleTest} disabled={isBusy}>
              Enviar correo de prueba
            </button>
          </div>
        </form>

        {isLoading ? (
          <p className="text-muted">Cargando…</p>
        ) : (
          <div className="table-responsive">
            <table className="table table-sm align-middle">
              <thead>
                <tr>
                  <th>Correo</th>
                  <th>Recibe avisos</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {recipients.map(recipient => (
                  <tr key={recipient.id}>
                    <td>{recipient.email}</td>
                    <td>
                      <div className="form-check form-switch m-0">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          role="switch"
                          aria-label={`Recibe avisos: ${recipient.email}`}
                          checked={Boolean(recipient.active)}
                          onChange={() => handleToggle(recipient)}
                          disabled={isBusy}
                        />
                      </div>
                    </td>
                    <td className="text-end">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => handleRemove(recipient)}
                        disabled={isBusy}
                      >
                        Quitar
                      </button>
                    </td>
                  </tr>
                ))}
                {recipients.length === 0 && !loadError ? (
                  <tr>
                    <td colSpan="3" className="text-muted">
                      Aún no hay destinatarios. Agrega al menos un correo.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default NotificationRecipientsPanel
