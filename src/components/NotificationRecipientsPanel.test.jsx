import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import NotificationRecipientsPanel from './NotificationRecipientsPanel'
import {
  addNotificationRecipient,
  listNotificationRecipients,
  removeNotificationRecipient,
  sendNotificationTestEmail,
  setNotificationRecipientActive,
} from '../services/adminV1Api'

jest.mock('../services/adminV1Api', () => ({
  addNotificationRecipient: jest.fn(),
  listNotificationRecipients: jest.fn(),
  removeNotificationRecipient: jest.fn(),
  sendNotificationTestEmail: jest.fn(),
  setNotificationRecipientActive: jest.fn(),
}))

const maca = { id: 1, email: 'maca@example.test', active: true, createdAt: '2026-12-10T12:00:00.000Z' }
const yo = { id: 2, email: 'yo@example.test', active: false, createdAt: '2026-12-10T12:00:00.000Z' }

const apiError = (status, code, message) => ({
  response: { status, data: { data: null, error: { code, message, details: [] } } },
})

beforeEach(() => {
  jest.resetAllMocks()
  listNotificationRecipients.mockResolvedValue({ data: [maca, yo], error: null })
})

test('shows the recipients with their state', async () => {
  render(<NotificationRecipientsPanel />)

  expect(await screen.findByText('maca@example.test')).toBeInTheDocument()
  expect(screen.getByText('yo@example.test')).toBeInTheDocument()
  expect(screen.getByLabelText('Recibe avisos: maca@example.test')).toBeChecked()
  expect(screen.getByLabelText('Recibe avisos: yo@example.test')).not.toBeChecked()
})

test('shows an empty state and a load error', async () => {
  listNotificationRecipients.mockResolvedValueOnce({ data: [], error: null })
  const { unmount } = render(<NotificationRecipientsPanel />)
  expect(await screen.findByText('Aún no hay destinatarios. Agrega al menos un correo.')).toBeInTheDocument()
  unmount()

  listNotificationRecipients.mockRejectedValueOnce(apiError(500, 'INTERNAL_ERROR', 'Unexpected server error'))
  render(<NotificationRecipientsPanel />)
  expect(await screen.findByRole('alert')).toHaveTextContent('Unexpected server error')
})

test('adds a recipient and reloads the list', async () => {
  addNotificationRecipient.mockResolvedValue({ data: { id: 3 }, error: null })
  render(<NotificationRecipientsPanel />)
  await screen.findByText('maca@example.test')

  fireEvent.change(screen.getByLabelText('Correo del destinatario'), { target: { value: ' nuevo@example.test ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Agregar' }))

  await waitFor(() => expect(addNotificationRecipient).toHaveBeenCalledWith('nuevo@example.test'))
  await waitFor(() => expect(listNotificationRecipients).toHaveBeenCalledTimes(2))
  expect(screen.getByLabelText('Correo del destinatario')).toHaveValue('')
})

test('rejects an invalid e-mail without calling the API and explains a duplicate', async () => {
  render(<NotificationRecipientsPanel />)
  await screen.findByText('maca@example.test')

  fireEvent.change(screen.getByLabelText('Correo del destinatario'), { target: { value: 'no-es-correo' } })
  fireEvent.click(screen.getByRole('button', { name: 'Agregar' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Ingresa un correo válido.')
  expect(addNotificationRecipient).not.toHaveBeenCalled()

  addNotificationRecipient.mockRejectedValue(apiError(409, 'DUPLICATE_ENTITY', 'Unique field already exists'))
  fireEvent.change(screen.getByLabelText('Correo del destinatario'), { target: { value: 'maca@example.test' } })
  fireEvent.click(screen.getByRole('button', { name: 'Agregar' }))
  expect(await screen.findByText('Ese correo ya está en la lista.')).toBeInTheDocument()
})

test('toggles a recipient', async () => {
  setNotificationRecipientActive.mockResolvedValue({ data: { ...yo, active: true }, error: null })
  render(<NotificationRecipientsPanel />)
  await screen.findByText('yo@example.test')

  fireEvent.click(screen.getByLabelText('Recibe avisos: yo@example.test'))

  await waitFor(() => expect(setNotificationRecipientActive).toHaveBeenCalledWith(2, true))
  await waitFor(() => expect(listNotificationRecipients).toHaveBeenCalledTimes(2))
})

test('removes a recipient only after confirmation', async () => {
  removeNotificationRecipient.mockResolvedValue({ data: { id: 1 }, error: null })
  const confirmSpy = jest.spyOn(window, 'confirm')
  render(<NotificationRecipientsPanel />)
  await screen.findByText('maca@example.test')
  const row = screen.getByText('maca@example.test').closest('tr')

  confirmSpy.mockReturnValueOnce(false)
  fireEvent.click(within(row).getByRole('button', { name: 'Quitar' }))
  expect(removeNotificationRecipient).not.toHaveBeenCalled()

  confirmSpy.mockReturnValueOnce(true)
  fireEvent.click(within(row).getByRole('button', { name: 'Quitar' }))
  await waitFor(() => expect(removeNotificationRecipient).toHaveBeenCalledWith(1))
  await waitFor(() => expect(listNotificationRecipients).toHaveBeenCalledTimes(2))
  confirmSpy.mockRestore()
})

test('sends a test e-mail and reports each outcome', async () => {
  render(<NotificationRecipientsPanel />)
  await screen.findByText('maca@example.test')
  const button = screen.getByRole('button', { name: 'Enviar correo de prueba' })

  sendNotificationTestEmail.mockResolvedValueOnce({ data: { sent: true, skipped: null }, error: null })
  fireEvent.click(button)
  expect(await screen.findByText('Correo de prueba enviado a los destinatarios activos.')).toBeInTheDocument()

  sendNotificationTestEmail.mockResolvedValueOnce({ data: { sent: false, skipped: 'SMTP_NOT_CONFIGURED' }, error: null })
  fireEvent.click(button)
  expect(await screen.findByText(/El envío de correos no está configurado en el servidor/)).toBeInTheDocument()

  sendNotificationTestEmail.mockResolvedValueOnce({ data: { sent: false, skipped: 'NO_ACTIVE_RECIPIENTS' }, error: null })
  fireEvent.click(button)
  expect(await screen.findByText('No hay destinatarios activos: no se envió nada.')).toBeInTheDocument()

  sendNotificationTestEmail.mockRejectedValueOnce(apiError(502, 'SMTP_SEND_FAILED', 'The test e-mail could not be sent'))
  fireEvent.click(button)
  expect(await screen.findByText('No se pudo enviar el correo de prueba. Revisa la configuración del servidor.')).toBeInTheDocument()
})
