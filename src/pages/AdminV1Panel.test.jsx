import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import axios from 'axios'
import * as XLSX from 'xlsx'
import AdminV1Panel from './AdminV1Panel'
import * as api from '../services/adminV1Api'

jest.mock('axios')
jest.mock('../services/adminV1Api')

const studies = [
  { id: 1, name: 'Lectura', year: '2026', active: '1' },
  { id: 2, name: 'Cálculo', year: '2026', active: '1' },
]
const users = [
  { id: 10, name: 'Carla', surname: 'Muñoz', email: 'carla@example.test', role: 'Evaluator', active: true, currentStudy: studies[0] },
  { id: 11, name: 'Paula', surname: 'Lagos', email: 'paula@example.test', role: 'Evaluator', active: true, gender: null },
  { id: 12, name: 'Ana', surname: 'Apoderada', email: 'ana@example.test', role: 'Parent', active: true },
]
const schools = [
  { id: 5, name: 'Colegio Uno', commune_id: 3, commune_name: 'Talca', active: '1' },
  { id: 6, name: 'Colegio Dos', commune_id: 3, commune_name: 'Talca', active: '1' },
]
const courses = [{ id: 7, school_id: 5, level: '1° Básico', letter: 'A', year: '2026', school_name: 'Colegio Uno' }]
const students = [{ id: 9, course_id: 7, school_id: 5, name: 'Niño', surname: 'Prueba', rut: '1-9', age: 7, gender: 'M' }]
const moments = [
  { id: 20, begin: '2026-03-02', until: '2026-07-31' },
  { id: 21, begin: '2026-08-01', until: '2100-01-01' },
]
const page = rows => ({ data: rows, meta: { total: rows.length } })

beforeEach(() => {
  // Not in jsdom; the side panel asks for it.
  window.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {} })
  jest.resetAllMocks()
  axios.get.mockResolvedValue({ data: [] })
  api.listStudies.mockResolvedValue(page(studies))
  api.listUsers.mockResolvedValue(page(users))
  api.listSchools.mockResolvedValue(page(schools))
  api.listCourses.mockImplementation(async ({ schoolId }) =>
    page(courses.filter(course => course.school_id === schoolId))
  )
  api.listStudents.mockResolvedValue(page(students))
  api.listAssignations.mockResolvedValue(page([]))
  api.listStudyMoments.mockResolvedValue({ data: moments })
  api.listNotificationRecipients.mockResolvedValue({ data: [] })
  api.getEvaluatorTestsSummary.mockResolvedValue({ data: [] })
})

const open = async section => {
  render(<AdminV1Panel />)
  await screen.findByText('Carla Muñoz')
  if (section) {
    fireEvent.click(
      within(screen.getByRole('navigation')).getByRole('button', { name: section })
    )
  }
}
const type = (label, value) =>
  fireEvent.change(within(screen.getByRole('dialog')).getByLabelText(label), { target: { value } })
const submit = name =>
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }))
const openMenu = async name => {
  fireEvent.click(screen.getByRole('button', { name: `Más acciones para ${name}` }))
  return screen.findByRole('button', { name: 'Restablecer contraseña' })
}

test('opens on the team and reaches the seven sections', async () => {
  await open()

  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Usuarios')
  expect(screen.queryByText('Ana Apoderada')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Apoderados' }))
  expect(screen.getByText('Ana Apoderada')).toBeInTheDocument()

  const nav = within(screen.getByRole('navigation'))
  for (const name of [
    'Asignaciones',
    'Tests por evaluador',
    'Estudios y momentos',
    'Colegios, cursos y alumnos',
    'Avisos por correo',
    'Respaldo administrativo',
  ]) {
    fireEvent.click(nav.getByRole('button', { name }))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(name)
    expect(nav.getByRole('button', { name })).toHaveAttribute('aria-current', 'page')
  }
  await waitFor(() => expect(api.getEvaluatorTestsSummary).toHaveBeenCalled())
})

test('highlights who has no study', async () => {
  await open()
  expect(screen.getByLabelText('Estudio de Paula Lagos')).toHaveClass('is-missing')
  expect(screen.getByLabelText('Estudio de Carla Muñoz')).not.toHaveClass('is-missing')
})

test('creates a user without gender and shows the generated password', async () => {
  api.createUser.mockResolvedValue({ data: { id: 13, temporaryPassword: 'gen-456' } })
  await open()
  fireEvent.click(screen.getByRole('button', { name: 'Crear usuario' }))
  type('Nombre', 'Luz')
  type('Correo', 'luz@example.test')
  expect(within(screen.getByRole('dialog')).queryByLabelText(/contraseña/i)).not.toBeInTheDocument()
  submit('Crear usuario')

  expect(await screen.findByText('Cuenta de Luz creada. Contraseña: gen-456 (cópiala ahora, no se puede volver a ver).')).toBeInTheDocument()
  expect(api.createUser).toHaveBeenCalledWith(
    expect.objectContaining({ name: 'Luz', email: 'luz@example.test', role: 'Evaluator', gender: null })
  )
  expect(api.createUser.mock.calls[0][0]).not.toHaveProperty('password')
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

test('keeps the form open with the error when saving fails', async () => {
  api.updateUser.mockRejectedValue({ response: { data: { error: { message: 'Correo repetido' } } } })
  await open()
  fireEvent.click(screen.getByRole('button', { name: 'Editar a Carla Muñoz' }))
  type('Nombre', 'Carla B')
  submit('Guardar cambios')

  expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('Correo repetido')
  expect(api.updateUser).toHaveBeenCalledWith(10, expect.objectContaining({ name: 'Carla B' }))
  expect(api.updateUser.mock.calls[0][1]).not.toHaveProperty('password')
  expect(within(screen.getByRole('dialog')).getByLabelText('Nombre')).toHaveValue('Carla B')
})

test('the row menu resets the password and shows the generated one', async () => {
  api.resetUserPassword.mockResolvedValue({ data: { temporaryPassword: 'abc-123' } })
  await open()
  fireEvent.click(await openMenu('Carla Muñoz'))

  expect(await screen.findByText('Contraseña de Carla Muñoz: abc-123 (cópiala ahora, no se puede volver a ver).')).toBeInTheDocument()
  expect(api.resetUserPassword).toHaveBeenCalledWith(10)
})

test('the row menu deactivates only after confirming', async () => {
  api.setUserActive.mockResolvedValue({ data: { active: false } })
  const confirm = jest.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  await open()

  await openMenu('Carla Muñoz')
  fireEvent.click(screen.getByRole('button', { name: 'Desactivar cuenta' }))
  expect(api.setUserActive).not.toHaveBeenCalled()

  await openMenu('Carla Muñoz')
  fireEvent.click(screen.getByRole('button', { name: 'Desactivar cuenta' }))
  await waitFor(() => expect(api.setUserActive).toHaveBeenCalledWith(10, false))
  const row = screen.getByText('Carla Muñoz').closest('tr')
  await waitFor(() => expect(within(row).getByText('Inactiva')).toBeInTheDocument())
  confirm.mockRestore()
})

test('"Ver sus tests" opens the detail of that person', async () => {
  api.getEvaluatorTestsSummary.mockResolvedValue({
    data: [{ evaluatorId: 10, name: 'Carla', surname: 'Muñoz', email: 'carla@example.test', role: 'Evaluator', tests: 3, students: 2 }],
  })
  api.listEvaluatorTests.mockResolvedValue({ data: [], meta: {} })
  await open()
  await openMenu('Carla Muñoz')
  fireEvent.click(screen.getByRole('button', { name: 'Ver sus tests' }))

  expect(await screen.findByText('Detalle de Carla Muñoz (3 tests)')).toBeInTheDocument()
  expect(api.listEvaluatorTests).toHaveBeenCalledWith({ evaluatorId: 10 })
  await screen.findByText(/Sin tests para este evaluador/)
})

test('"Ver sus tests" says so when the person has none', async () => {
  await open()
  await openMenu('Paula Lagos')
  fireEvent.click(screen.getByRole('button', { name: 'Ver sus tests' }))
  expect(await screen.findByText('Paula Lagos aún no ha enviado tests.')).toBeInTheDocument()
})

test('opens a moment after warning which one it closes', async () => {
  api.updateMoment.mockResolvedValue({})
  api.createStudyMoment.mockResolvedValue({})
  await open('Estudios y momentos')

  expect(await screen.findByText('Momento 2')).toBeInTheDocument()
  expect(screen.getByText('sin término')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Abrir momento' }))
  type('Fecha de inicio', '2026-12-16')
  expect(screen.getByText('El momento 2 terminará el 15 dic 2026.')).toBeInTheDocument()
  submit('Abrir momento')

  expect(await screen.findByText('Momento 3 abierto. El momento 2 quedó cerrado.')).toBeInTheDocument()
  expect(api.updateMoment).toHaveBeenCalledWith(21, { begin: '2026-08-01', until: '2026-12-15' })
  expect(api.createStudyMoment).toHaveBeenCalledWith(1, { begin: '2026-12-16', until: '2100-01-01' })
})

test('rejects a moment that starts before the last one', async () => {
  await open('Estudios y momentos')
  await screen.findByText('Momento 2')
  fireEvent.click(screen.getByRole('button', { name: 'Abrir momento' }))
  type('Fecha de inicio', '2026-08-01')
  submit('Abrir momento')

  expect(await screen.findByRole('alert')).toHaveTextContent('posterior al inicio del último momento')
  expect(api.createStudyMoment).not.toHaveBeenCalled()
  expect(api.updateMoment).not.toHaveBeenCalled()
})

test('edits the dates of a moment and the data of a study', async () => {
  api.updateMoment.mockResolvedValue({})
  api.updateStudy.mockResolvedValue({})
  await open('Estudios y momentos')
  fireEvent.click(await screen.findByRole('button', { name: 'Editar fechas del momento 1' }))
  type(/Fecha de término/, '2026-07-30')
  submit('Guardar cambios')
  await waitFor(() =>
    expect(api.updateMoment).toHaveBeenCalledWith(20, { begin: '2026-03-02', until: '2026-07-30' })
  )
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

  fireEvent.click(screen.getByRole('button', { name: 'Editar Cálculo' }))
  type('Estado', '0')
  submit('Guardar cambios')
  await waitFor(() =>
    expect(api.updateStudy).toHaveBeenCalledWith(2, { year: '2026', name: 'Cálculo', active: '0' })
  )
  await screen.findByText('Estudio Cálculo actualizado.')
})

test('a late answer does not show the moments of another study', async () => {
  let answerFirst
  api.listStudyMoments.mockImplementation(id =>
    id === 1
      ? new Promise(resolve => { answerFirst = resolve })
      : Promise.resolve({ data: [{ id: 30, begin: '2025-01-01', until: '2025-02-01' }] })
  )
  await open('Estudios y momentos')
  fireEvent.click(screen.getByRole('button', { name: 'Ver momentos de Cálculo' }))
  expect(await screen.findByText('1 ene 2025')).toBeInTheDocument()

  answerFirst({ data: moments })
  await waitFor(() => expect(screen.queryByText('2 mar 2026')).not.toBeInTheDocument())
  expect(screen.getByText('1 ene 2025')).toBeInTheDocument()
})

test('a new school stays selected', async () => {
  const created = { id: 8, name: 'Colegio Nuevo', commune_id: 3, commune_name: 'Talca', active: '1' }
  api.createSchool.mockResolvedValue({ data: created })
  await open('Colegios, cursos y alumnos')
  expect(await screen.findByText('Niño Prueba')).toBeInTheDocument()

  api.listSchools.mockResolvedValue(page([...schools, created]))
  fireEvent.click(screen.getByRole('button', { name: 'Crear colegio' }))
  type('Nombre', 'Colegio Nuevo')
  type(/Número de la comuna/, '3')
  type('Calle', 'Uno')
  type('Número', '12')
  submit('Crear colegio')

  await waitFor(() => expect(screen.getByRole('button', { name: /Colegio Nuevo/ })).toHaveAttribute('aria-pressed', 'true'))
  expect(await screen.findByText('Este colegio aún no tiene cursos.')).toBeInTheDocument()
})

test('edits a student', async () => {
  api.updateStudent.mockResolvedValue({})
  await open('Colegios, cursos y alumnos')
  fireEvent.click(await screen.findByRole('button', { name: 'Editar a Niño Prueba' }))
  type('Edad', '8')
  submit('Guardar cambios')
  expect(await screen.findByText('Alumno actualizado.')).toBeInTheDocument()
  expect(api.updateStudent).toHaveBeenCalledWith(9, expect.objectContaining({ age: 8, course_id: '7', rut: '1-9' }))
})

test('imports students from Excel into the selected course', async () => {
  api.createStudent.mockResolvedValue({})
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(
    book,
    XLSX.utils.aoa_to_sheet([
      ['Nombre', 'Apellido', 'Rut', 'Genero', 'Edad'],
      ['Alumno', 'Uno', '2-7', 'M', 8],
    ]),
    'Hoja1'
  )
  const buffer = XLSX.write(book, { type: 'array', bookType: 'xlsx' })

  await open('Colegios, cursos y alumnos')
  await screen.findByText('Niño Prueba')
  fireEvent.click(screen.getByRole('button', { name: 'Importar Excel' }))
  const dialog = within(screen.getByRole('dialog'))
  fireEvent.change(dialog.getByLabelText(/Archivo Excel/), {
    target: { files: [{ name: 'curso.xlsx', arrayBuffer: async () => buffer }] },
  })
  expect(await dialog.findByText('Alumno Uno')).toBeInTheDocument()
  submit('Importar alumnos')

  expect(await screen.findByText('1 alumnos creados en el curso.')).toBeInTheDocument()
  expect(api.createStudent).toHaveBeenCalledWith(
    expect.objectContaining({ course_id: '7', name: 'Alumno', surname: 'Uno', rut: '2-7', gender: 'M', age: 8 })
  )
})

test('creates an assignation without a school', async () => {
  api.createAssignation.mockResolvedValue({})
  await open('Asignaciones')
  fireEvent.click(screen.getByRole('button', { name: 'Crear asignación' }))
  type('Cuenta', '12')
  type('RUT del alumno', '1-9')
  type(/Número del tipo/, '2')
  submit('Crear asignación')

  expect(await screen.findByText('Asignación creada.')).toBeInTheDocument()
  expect(api.createAssignation).toHaveBeenCalledWith({
    user_id: '12',
    assignation_type_id: '2',
    student_rut: '1-9',
  })
})
