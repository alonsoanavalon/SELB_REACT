import { useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import * as XLSX from 'xlsx'
import {
  createAssignation,
  createCourse,
  createSchool,
  createStudy,
  createStudyMoment,
  createStudent,
  createUser,
  deleteAssignation,
  listAssignations,
  listCourses,
  listSchools,
  listStudies,
  listStudyMoments,
  listStudents,
  listUsers,
  resetUserPassword,
  setUserActive,
  setUserStudy,
  updateCourse,
  updateMoment,
  updateSchool,
  updateStudent,
  updateStudy,
  updateUser,
} from '../services/adminV1Api'
import EvaluatorTestsPanel from '../components/EvaluatorTestsPanel'
import NotificationRecipientsPanel from '../components/NotificationRecipientsPanel'
import AdminDrawer from '../components/admin/AdminDrawer'
import AdminNav from '../components/admin/AdminNav'
import AssignationsSection, { AssignationForm } from '../components/admin/AssignationsSection'
import BackupSection from '../components/admin/BackupSection'
import StructureSection, {
  CourseForm,
  SchoolForm,
  StudentForm,
  StudentImportForm,
  courseName,
} from '../components/admin/StructureSection'
import StudiesSection, {
  EditMomentForm,
  OpenMomentForm,
  StudyForm,
} from '../components/admin/StudiesSection'
import UsersSection, { UserForm } from '../components/admin/UsersSection'
import { ROLES } from '../components/constants'
import { OPEN_ENDED_DATE, knownOptions, numberMoments, personName } from '../services/adminPanel'
import { authHeaders } from '../services/session'
import '../css/admin.css'

// Only its hash is stored, so a generated password is shown once.
const COPY_PASSWORD_HINT = '(cópiala ahora, no se puede volver a ver).'

const DEFAULT_USER_ROLES = [ROLES.ADMIN, ROLES.EVALUATOR, ROLES.TEACHER, ROLES.PARENT]

const initialStudyForm = {
  year: String(new Date().getFullYear()),
  name: '',
  active: '1',
}

const initialMomentForm = {
  begin: '',
  until: OPEN_ENDED_DATE,
}

const initialSchoolForm = {
  commune_id: '',
  name: '',
  street: '',
  number: '',
  phone: '',
  active: '1',
}

const initialCourseForm = {
  school_id: '',
  level: '',
  letter: '',
  year: String(new Date().getFullYear()),
}

const initialStudentForm = {
  course_id: '',
  name: '',
  surname: '',
  rut: '',
  age: '',
  gender: 'M',
  birthday: '',
}

const initialUserForm = {
  email: '',
  name: '',
  surname: '',
  role: ROLES.EVALUATOR,
  picture: '',
  gender: '',
  rut: '',
}

const initialAssignationForm = {
  user_id: '',
  school_id: '',
  student_rut: '',
  assignation_type_id: '',
}

const extractErrorMessage = (error, fallbackMessage) => {
  const backendMessage =
    error && error.response && error.response.data && error.response.data.error
      ? error.response.data.error.message
      : ''

  return backendMessage || fallbackMessage
}

const toDateInputValue = value => {
  if (!value) {
    return ''
  }

  return String(value).slice(0, 10)
}

const shiftDate = (dateString, days) => {
  if (!dateString) {
    return ''
  }

  const [year, month, day] = dateString.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

const normalizeExcelHeader = value =>
  String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')

const normalizeGender = value => {
  const normalized = String(value || '').trim().toUpperCase()

  if (normalized === 'M' || normalized === 'MASCULINO' || normalized === 'HOMBRE') {
    return 'M'
  }

  if (normalized === 'F' || normalized === 'FEMENINO' || normalized === 'MUJER') {
    return 'F'
  }

  return ''
}

const mapStudyToForm = study => ({
  year: String(study.year || ''),
  name: study.name || '',
  active: String(study.active == null ? '1' : study.active),
})

const mapSchoolToForm = school => ({
  commune_id: String(school.commune_id || ''),
  name: school.name || '',
  street: school.street || '',
  number: school.number || '',
  phone: school.phone || '',
  active: String(school.active == null ? '1' : school.active),
})

const mapCourseToForm = course => ({
  school_id: String(course.school_id || ''),
  level: course.level || '',
  letter: course.letter || '',
  year: String(course.year || new Date().getFullYear()),
})

const mapStudentToForm = student => ({
  course_id: String(student.course_id || ''),
  name: student.name || '',
  surname: student.surname || '',
  rut: student.rut || '',
  age: String(student.age == null ? '' : student.age),
  gender: student.gender || 'M',
  birthday: toDateInputValue(student.birthday),
})

const mapUserToForm = user => ({
  email: user.email || '',
  name: user.name || '',
  surname: user.surname || '',
  role: user.role || ROLES.EVALUATOR,
  picture: user.picture || '',
  gender: user.gender || '',
  rut: user.rut || '',
})

const parseStudentImportWorkbook = fileBuffer => {
  const workbook = XLSX.read(fileBuffer, { type: 'array' })
  const firstSheetName = workbook.SheetNames[0]

  if (!firstSheetName) {
    return {
      rows: [],
      errors: ['El archivo Excel no contiene hojas para importar.'],
    }
  }

  const sheet = workbook.Sheets[firstSheetName]
  const matrix = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: '',
    raw: false,
  })

  if (!Array.isArray(matrix) || matrix.length < 2) {
    return {
      rows: [],
      errors: ['El archivo Excel debe incluir encabezados y al menos una fila de alumnos.'],
    }
  }

  const headers = matrix[0].map(normalizeExcelHeader)
  const getHeaderIndex = aliases => headers.findIndex(header => aliases.includes(header))

  const columnIndexes = {
    name: getHeaderIndex(['nombre', 'nombres', 'name']),
    surname: getHeaderIndex(['apellido', 'apellidos', 'surname']),
    rut: getHeaderIndex(['rut']),
    gender: getHeaderIndex(['genero', 'sexo', 'gender']),
    age: getHeaderIndex(['edad', 'age']),
    birthday: getHeaderIndex(['fechanacimiento', 'birthday', 'fecha', 'nacimiento']),
  }

  const missingColumns = Object.entries(columnIndexes)
    .filter(([key, index]) => index < 0 && key !== 'birthday')
    .map(([key]) => key)

  if (missingColumns.length > 0) {
    return {
      rows: [],
      errors: [
        `Faltan columnas requeridas en el Excel: ${missingColumns.join(', ')}. Usa Nombre, Apellido, Rut, Genero y Edad.`,
      ],
    }
  }

  const rows = []
  const errors = []

  matrix.slice(1).forEach((row, index) => {
    const rowNumber = index + 2
    const rawName = String(row[columnIndexes.name] || '').trim()
    const rawSurname = String(row[columnIndexes.surname] || '').trim()
    const rawRut = String(row[columnIndexes.rut] || '').trim()
    const rawGender = normalizeGender(row[columnIndexes.gender])
    const rawAge = Number(String(row[columnIndexes.age] || '').trim())
    const rawBirthday =
      columnIndexes.birthday >= 0 ? String(row[columnIndexes.birthday] || '').trim() : ''

    const isEmptyRow = !rawName && !rawSurname && !rawRut && !String(row[columnIndexes.age] || '').trim()
    if (isEmptyRow) {
      return
    }

    if (!rawName || !rawSurname || !rawRut) {
      errors.push(`Fila ${rowNumber}: Nombre, Apellido y Rut son obligatorios.`)
      return
    }

    if (!rawGender) {
      errors.push(`Fila ${rowNumber}: Genero debe ser M/F o Masculino/Femenino.`)
      return
    }

    if (!Number.isInteger(rawAge) || rawAge < 0 || rawAge > 120) {
      errors.push(`Fila ${rowNumber}: Edad debe ser un entero entre 0 y 120.`)
      return
    }

    rows.push({
      rowNumber,
      name: rawName,
      surname: rawSurname,
      rut: rawRut,
      gender: rawGender,
      age: rawAge,
      birthday: rawBirthday,
    })
  })

  return {
    rows,
    errors,
  }
}

const loadAllPages = async (request, params = {}) => {
  const pageSize = 100
  const rows = []
  let page = 1
  let total = null

  do {
    const response = await request({ ...params, page, pageSize })
    const pageRows = Array.isArray(response.data) ? response.data : []
    rows.push(...pageRows)
    total = response.meta && Number.isInteger(response.meta.total) ? response.meta.total : rows.length
    page += 1
  } while (rows.length < total)

  return rows
}

function AdminV1Panel() {
  const [activeModule, setActiveModule] = useState('users')
  const [drawer, setDrawer] = useState(null)
  const [testsOwner, setTestsOwner] = useState(null)
  const momentsRequest = useRef(0)
  const [studies, setStudies] = useState([])
  const [selectedStudyId, setSelectedStudyId] = useState(null)
  const [moments, setMoments] = useState([])
  const [schools, setSchools] = useState([])
  const [selectedSchoolId, setSelectedSchoolId] = useState(null)
  const [courses, setCourses] = useState([])
  const [selectedCourseId, setSelectedCourseId] = useState(null)
  const [students, setStudents] = useState([])
  const [users, setUsers] = useState([])
  const [assignations, setAssignations] = useState([])
  const [instruments, setInstruments] = useState([])
  const [studyForm, setStudyForm] = useState(initialStudyForm)
  const [momentForm, setMomentForm] = useState(initialMomentForm)
  const [schoolForm, setSchoolForm] = useState(initialSchoolForm)
  const [courseForm, setCourseForm] = useState(initialCourseForm)
  const [studentForm, setStudentForm] = useState(initialStudentForm)
  const [userForm, setUserForm] = useState(initialUserForm)
  const [assignationForm, setAssignationForm] = useState(initialAssignationForm)
  const [editingStudyId, setEditingStudyId] = useState(null)
  const [editingMomentId, setEditingMomentId] = useState(null)
  const [editingMomentForm, setEditingMomentForm] = useState(initialMomentForm)
  const [editingSchoolId, setEditingSchoolId] = useState(null)
  const [editingCourseId, setEditingCourseId] = useState(null)
  const [editingStudentId, setEditingStudentId] = useState(null)
  const [editingUserId, setEditingUserId] = useState(null)
  const [studentImportRows, setStudentImportRows] = useState([])
  const [studentImportErrors, setStudentImportErrors] = useState([])
  const [studentImportFileName, setStudentImportFileName] = useState('')
  const [isImportingStudents, setIsImportingStudents] = useState(false)
  const [backupStudyId, setBackupStudyId] = useState('')
  const [backupImportFileName, setBackupImportFileName] = useState('')
  const [backupImportRows, setBackupImportRows] = useState([])
  const [backupImportErrors, setBackupImportErrors] = useState([])
  const [isSubmittingBackup, setIsSubmittingBackup] = useState(false)
  const [isLoadingStudies, setIsLoadingStudies] = useState(false)
  const [isLoadingMoments, setIsLoadingMoments] = useState(false)
  const [isLoadingSchools, setIsLoadingSchools] = useState(false)
  const [isLoadingCourses, setIsLoadingCourses] = useState(false)
  const [isLoadingStudents, setIsLoadingStudents] = useState(false)
  const [isLoadingUsers, setIsLoadingUsers] = useState(false)
  const [isLoadingAssignations, setIsLoadingAssignations] = useState(false)
  const [feedback, setFeedback] = useState({
    type: null,
    message: '',
  })

  const selectedStudy = useMemo(
    () => studies.find(study => study.id === selectedStudyId) || null,
    [studies, selectedStudyId]
  )

  const selectedSchool = useMemo(
    () => schools.find(school => school.id === selectedSchoolId) || null,
    [schools, selectedSchoolId]
  )

  const selectedCourse = useMemo(
    () => courses.find(course => course.id === selectedCourseId) || null,
    [courses, selectedCourseId]
  )

  const filteredCourses = useMemo(
    () => courses.filter(course => course.school_id === selectedSchoolId),
    [courses, selectedSchoolId]
  )

  const filteredStudents = useMemo(
    () =>
      students.filter(student => {
        if (selectedCourseId) {
          return student.course_id === selectedCourseId
        }

        if (selectedSchoolId) {
          return student.school_id === selectedSchoolId
        }

        return true
      }),
    [students, selectedCourseId, selectedSchoolId]
  )

  const userRoles = useMemo(() => {
    const discoveredRoles = users
      .map(user => user.role)
      .filter(role => typeof role === 'string' && role.trim() !== '')

    return Array.from(new Set([...DEFAULT_USER_ROLES, ...discoveredRoles]))
  }, [users])

  const numberedMoments = useMemo(() => numberMoments(moments), [moments])
  const lastMoment = numberedMoments[0] || null

  const loadSchools = async () => {
    setIsLoadingSchools(true)
    try {
      const rows = await loadAllPages(listSchools)
      setSchools(rows)
    } catch (error) {
      setFeedback({
        type: 'danger',
        message: extractErrorMessage(error, 'No fue posible cargar colegios.'),
      })
    } finally {
      setIsLoadingSchools(false)
    }
  }

  const loadCourses = async schoolId => {
    if (!schoolId) {
      setCourses([])
      return
    }

    setIsLoadingCourses(true)
    try {
      const rows = await loadAllPages(listCourses, { schoolId })
      setCourses(rows)
    } catch (error) {
      setFeedback({
        type: 'danger',
        message: extractErrorMessage(error, 'No fue posible cargar cursos.'),
      })
    } finally {
      setIsLoadingCourses(false)
    }
  }

  const loadStudents = async ({ schoolId, courseId } = {}) => {
    if (!schoolId && !courseId) {
      setStudents([])
      return
    }

    setIsLoadingStudents(true)
    try {
      const rows = await loadAllPages(listStudents, {
        ...(schoolId ? { schoolId } : {}),
        ...(courseId ? { courseId } : {}),
      })
      setStudents(rows)
    } catch (error) {
      setFeedback({
        type: 'danger',
        message: extractErrorMessage(error, 'No fue posible cargar alumnos.'),
      })
    } finally {
      setIsLoadingStudents(false)
    }
  }

  const loadUsers = async () => {
    setIsLoadingUsers(true)
    try {
      const rows = await loadAllPages(listUsers)
      setUsers(rows)
    } catch (error) {
      setFeedback({
        type: 'danger',
        message: extractErrorMessage(error, 'No fue posible cargar usuarios.'),
      })
    } finally {
      setIsLoadingUsers(false)
    }
  }

  const loadAssignations = async () => {
    setIsLoadingAssignations(true)
    try {
      setAssignations(await loadAllPages(listAssignations))
    } catch (error) {
      setFeedback({
        type: 'danger',
        message: extractErrorMessage(error, 'No fue posible cargar asignaciones.'),
      })
    } finally {
      setIsLoadingAssignations(false)
    }
  }

  const loadStudies = async () => {
    setIsLoadingStudies(true)
    try {
      const rows = await loadAllPages(listStudies)
      setStudies(rows)
      if (rows.length === 0) {
        setSelectedStudyId(null)
      } else if (!rows.some(study => study.id === selectedStudyId)) {
        setSelectedStudyId(rows[0].id)
      }
    } catch (error) {
      setFeedback({
        type: 'danger',
        message: extractErrorMessage(error, 'No fue posible cargar los estudios.'),
      })
    } finally {
      setIsLoadingStudies(false)
    }
  }

  const loadMoments = async studyId => {
    // Only the latest request counts: a late answer must not show another study's moments.
    momentsRequest.current += 1
    const requestId = momentsRequest.current
    const isLatest = () => requestId === momentsRequest.current

    if (!studyId) {
      setMoments([])
      return
    }

    setIsLoadingMoments(true)
    try {
      const response = await listStudyMoments(studyId)
      if (isLatest()) {
        setMoments(Array.isArray(response.data) ? response.data : [])
      }
    } catch (error) {
      if (isLatest()) {
        setMoments([])
        setFeedback({
          type: 'danger',
          message: extractErrorMessage(error, 'No fue posible cargar los momentos del estudio.'),
        })
      }
    } finally {
      if (isLatest()) {
        setIsLoadingMoments(false)
      }
    }
  }

  const loadInstruments = async () => {
    try {
      const response = await axios.get(`${process.env.REACT_APP_API_URL}/instruments`, {
        withCredentials: true,
      })
      setInstruments(Array.isArray(response.data) ? response.data : [])
    } catch (_error) {
      setInstruments([])
    }
  }

  useEffect(() => {
    loadSchools()
    loadUsers()
    loadAssignations()
    loadStudies()
    loadInstruments()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadMoments(selectedStudyId)
  }, [selectedStudyId])

  useEffect(() => {
    setSelectedCourseId(null)
    setStudents([])
    loadCourses(selectedSchoolId)
  }, [selectedSchoolId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadStudents({ schoolId: selectedSchoolId, courseId: selectedCourseId })
  }, [selectedSchoolId, selectedCourseId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (schools.length > 0 && !schools.some(school => school.id === selectedSchoolId)) {
      setSelectedSchoolId(schools[0].id)
    }

    if (schools.length === 0) {
      setSelectedSchoolId(null)
    }
  }, [schools, selectedSchoolId])

  useEffect(() => {
    if (filteredCourses.length > 0 && !filteredCourses.some(course => course.id === selectedCourseId)) {
      setSelectedCourseId(filteredCourses[0].id)
    }

    if (filteredCourses.length === 0) {
      setSelectedCourseId(null)
    }
  }, [filteredCourses, selectedCourseId])

  useEffect(() => {
    if (!editingCourseId && selectedSchoolId) {
      setCourseForm(current => ({ ...current, school_id: String(selectedSchoolId) }))
    }
  }, [editingCourseId, selectedSchoolId])

  useEffect(() => {
    if (!studentForm.course_id && selectedCourseId) {
      setStudentForm(current => ({ ...current, course_id: String(selectedCourseId) }))
    }
  }, [studentForm.course_id, selectedCourseId])

  useEffect(() => {
    if (!backupStudyId && studies.length > 0) {
      setBackupStudyId(String(studies[0].id))
    }
  }, [backupStudyId, studies])

  const resetStudyEditor = () => {
    setEditingStudyId(null)
    setStudyForm(initialStudyForm)
  }

  const resetSchoolEditor = () => {
    setEditingSchoolId(null)
    setSchoolForm(initialSchoolForm)
  }

  const resetCourseEditor = () => {
    setEditingCourseId(null)
    setCourseForm({
      ...initialCourseForm,
      school_id: selectedSchoolId ? String(selectedSchoolId) : '',
    })
  }

  const resetStudentEditor = () => {
    setEditingStudentId(null)
    setStudentForm({
      ...initialStudentForm,
      course_id: selectedCourseId ? String(selectedCourseId) : '',
    })
  }

  const resetUserEditor = () => {
    setEditingUserId(null)
    setUserForm(initialUserForm)
  }

  const openDrawer = name => {
    setFeedback({ type: null, message: '' })
    setDrawer(name)
  }

  const closeDrawer = () => {
    setFeedback({ type: null, message: '' })
    setDrawer(null)
  }

  const changeModule = moduleName => {
    setFeedback({ type: null, message: '' })
    setTestsOwner(null)
    setActiveModule(moduleName)
  }

  const setField = setter => (field, value) =>
    setter(current => ({ ...current, [field]: value }))

  const startStudyCreate = () => {
    resetStudyEditor()
    openDrawer('study')
  }

  const startStudyEdit = study => {
    setEditingStudyId(study.id)
    setStudyForm(mapStudyToForm(study))
    openDrawer('study')
  }

  const startMomentOpen = () => {
    setMomentForm(initialMomentForm)
    openDrawer('openMoment')
  }

  const startMomentEdit = moment => {
    setEditingMomentId(moment.id)
    setEditingMomentForm({
      begin: toDateInputValue(moment.begin),
      until: toDateInputValue(moment.until),
    })
    openDrawer('editMoment')
  }

  const startSchoolCreate = () => {
    resetSchoolEditor()
    openDrawer('school')
  }

  const startSchoolEdit = school => {
    setEditingSchoolId(school.id)
    setSchoolForm(mapSchoolToForm(school))
    openDrawer('school')
  }

  const startCourseCreate = () => {
    resetCourseEditor()
    openDrawer('course')
  }

  const startCourseEdit = course => {
    setEditingCourseId(course.id)
    setCourseForm(mapCourseToForm(course))
    openDrawer('course')
  }

  const startStudentCreate = () => {
    resetStudentEditor()
    openDrawer('student')
  }

  const startStudentEdit = student => {
    setEditingStudentId(student.id)
    setStudentForm(mapStudentToForm(student))
    openDrawer('student')
  }

  const startStudentImport = () => {
    setStudentImportFileName('')
    setStudentImportRows([])
    setStudentImportErrors([])
    openDrawer('studentImport')
  }

  const startUserCreate = () => {
    resetUserEditor()
    openDrawer('user')
  }

  const startUserEdit = user => {
    setEditingUserId(user.id)
    setUserForm(mapUserToForm(user))
    openDrawer('user')
  }

  const startAssignationCreate = () => {
    setAssignationForm(initialAssignationForm)
    openDrawer('assignation')
  }

  const showUserTests = user => {
    changeModule('evaluatorTests')
    setTestsOwner(user)
  }

  const handleStudySubmit = async event => {
    event.preventDefault()
    setFeedback({ type: null, message: '' })

    try {
      if (editingStudyId) {
        await updateStudy(editingStudyId, studyForm)
        setFeedback({
          type: 'success',
          message: `Estudio ${studyForm.name} actualizado.`,
        })
      } else {
        const response = await createStudy(studyForm)
        const created = response.data
        setFeedback({
          type: 'success',
          message: `Estudio ${studyForm.name} creado.`,
        })
        if (created && created.id) {
          setSelectedStudyId(created.id)
        }
      }

      setDrawer(null)
      await loadStudies()
    } catch (error) {
      setFeedback({
        type: 'danger',
        message: extractErrorMessage(error, 'No fue posible guardar el estudio.'),
      })
    }
  }

  const handleMomentUpdate = async event => {
    event.preventDefault()
    if (!editingMomentId) {
      return
    }

    setFeedback({ type: null, message: '' })

    try {
      await updateMoment(editingMomentId, editingMomentForm)
      setFeedback({
        type: 'success',
        message: 'Fechas del momento actualizadas.',
      })
      setDrawer(null)
      await loadMoments(selectedStudyId)
    } catch (error) {
      setFeedback({
        type: 'danger',
        message: extractErrorMessage(error, 'No fue posible actualizar el momento.'),
      })
    }
  }

  const handleAppendMoment = async event => {
    event.preventDefault()
    if (!selectedStudyId) {
      setFeedback({
        type: 'warning',
        message: 'Selecciona un estudio antes de agregar un nuevo momento.',
      })
      return
    }

    if (!momentForm.begin) {
      setFeedback({
        type: 'warning',
        message: 'Debes indicar la fecha de inicio del nuevo momento.',
      })
      return
    }

    if (lastMoment && momentForm.begin <= toDateInputValue(lastMoment.begin)) {
      setFeedback({
        type: 'warning',
        message: 'La fecha de inicio del nuevo momento debe ser posterior al inicio del último momento.',
      })
      return
    }

    setFeedback({ type: null, message: '' })

    try {
      if (lastMoment) {
        await updateMoment(lastMoment.id, {
          begin: toDateInputValue(lastMoment.begin),
          until: shiftDate(momentForm.begin, -1),
        })
      }

      await createStudyMoment(selectedStudyId, {
        begin: momentForm.begin,
        until: OPEN_ENDED_DATE,
      })

      setDrawer(null)
      setFeedback({
        type: 'success',
        message: lastMoment
          ? `Momento ${lastMoment.number + 1} abierto. El momento ${lastMoment.number} quedó cerrado.`
          : 'Momento 1 abierto.',
      })
      await loadMoments(selectedStudyId)
    } catch (error) {
      setFeedback({
        type: 'danger',
        message: extractErrorMessage(error, 'No fue posible agregar el nuevo momento.'),
      })
    }
  }

  const handleSchoolSubmit = async event => {
    event.preventDefault()
    setFeedback({ type: null, message: '' })

    try {
      if (editingSchoolId) {
        await updateSchool(editingSchoolId, schoolForm)
        setFeedback({ type: 'success', message: 'Colegio actualizado.' })
        setDrawer(null)
        await loadSchools()
        await loadCourses(selectedSchoolId)
        await loadStudents({ schoolId: selectedSchoolId, courseId: selectedCourseId })
      } else {
        const response = await createSchool(schoolForm)
        const created = response.data
        setFeedback({ type: 'success', message: 'Colegio creado.' })
        setDrawer(null)
        // Select it once it is in the list; its courses load with the selection.
        await loadSchools()
        if (created && created.id) {
          setSelectedSchoolId(created.id)
        }
      }
    } catch (error) {
      setFeedback({
        type: 'danger',
        message: extractErrorMessage(error, 'No fue posible guardar el colegio.'),
      })
    }
  }

  const handleCourseSubmit = async event => {
    event.preventDefault()
    setFeedback({ type: null, message: '' })

    try {
      if (editingCourseId) {
        await updateCourse(editingCourseId, courseForm)
        setFeedback({ type: 'success', message: 'Curso actualizado.' })
        setDrawer(null)
        await loadCourses(selectedSchoolId)
        await loadStudents({ schoolId: selectedSchoolId, courseId: selectedCourseId })
      } else {
        const response = await createCourse(courseForm)
        const created = response.data
        setFeedback({ type: 'success', message: 'Curso creado.' })
        setDrawer(null)
        await loadCourses(selectedSchoolId)
        if (created && created.id) {
          setSelectedCourseId(created.id)
        }
      }
    } catch (error) {
      setFeedback({
        type: 'danger',
        message: extractErrorMessage(error, 'No fue posible guardar el curso.'),
      })
    }
  }

  const buildStudentPayload = () => ({
    ...studentForm,
    age: Number(studentForm.age),
  })

  const handleStudentSubmit = async event => {
    event.preventDefault()
    setFeedback({ type: null, message: '' })

    try {
      if (editingStudentId) {
        await updateStudent(editingStudentId, buildStudentPayload())
        setFeedback({ type: 'success', message: 'Alumno actualizado.' })
      } else {
        await createStudent(buildStudentPayload())
        setFeedback({ type: 'success', message: 'Alumno creado.' })
      }

      setDrawer(null)
      await loadStudents({ schoolId: selectedSchoolId, courseId: selectedCourseId })
      await loadAssignations()
    } catch (error) {
      setFeedback({
        type: 'danger',
        message: extractErrorMessage(error, 'No fue posible guardar el alumno.'),
      })
    }
  }

  const handleStudentImportFile = async event => {
    const [file] = event.target.files || []
    if (!file) {
      return
    }

    try {
      const buffer = await file.arrayBuffer()
      const parsed = parseStudentImportWorkbook(buffer)
      setStudentImportFileName(file.name)
      setStudentImportRows(parsed.rows)
      setStudentImportErrors(parsed.errors)

      if (parsed.errors.length === 0) {
        setFeedback({
          type: 'info',
          message: `Excel ${file.name} cargado con ${parsed.rows.length} alumnos listos para importar. Revisa la lista antes de continuar.`,
        })
      }
    } catch (_error) {
      setStudentImportFileName(file.name)
      setStudentImportRows([])
      setStudentImportErrors(['No fue posible leer el archivo Excel seleccionado.'])
    }
  }

  const handleStudentImport = async () => {
    if (!selectedCourseId) {
      setFeedback({
        type: 'warning',
        message: 'Selecciona un curso antes de importar alumnos desde Excel.',
      })
      return
    }

    if (studentImportRows.length === 0 || studentImportErrors.length > 0) {
      setFeedback({
        type: 'warning',
        message: 'Corrige el archivo Excel antes de iniciar la carga masiva.',
      })
      return
    }

    setIsImportingStudents(true)
    setFeedback({ type: null, message: '' })

    let createdCounter = 0
    const failedRows = []

    try {
      for (const row of studentImportRows) {
        try {
          await createStudent({
            course_id: String(selectedCourseId),
            name: row.name,
            surname: row.surname,
            rut: row.rut,
            gender: row.gender,
            age: row.age,
            birthday: row.birthday,
          })
          createdCounter += 1
        } catch (error) {
          failedRows.push(`Fila ${row.rowNumber}: ${extractErrorMessage(error, 'datos no válidos')}`)
        }
      }

      await loadStudents({ schoolId: selectedSchoolId, courseId: selectedCourseId })
      await loadAssignations()
      setFeedback({
        type: failedRows.length === 0 ? 'success' : 'warning',
        message:
          failedRows.length === 0
            ? `${createdCounter} alumnos creados en el curso.`
            : `${createdCounter} alumnos creados y ${failedRows.length} filas con problemas.`,
      })
      setStudentImportErrors(failedRows)
      if (failedRows.length === 0) {
        setDrawer(null)
      }
    } finally {
      setIsImportingStudents(false)
    }
  }

  const handleUserSubmit = async event => {
    event.preventDefault()
    setFeedback({ type: null, message: '' })

    // The API rejects an empty gender; null means it was not given.
    const payload = { ...userForm, gender: userForm.gender || null }

    try {
      if (editingUserId) {
        await updateUser(editingUserId, payload)
        setFeedback({ type: 'success', message: `Cuenta de ${personName(userForm)} actualizada.` })
      } else {
        const response = await createUser(payload)
        setFeedback({
          type: 'success',
          message: `Cuenta de ${personName(userForm)} creada. Contraseña: ${response.data.temporaryPassword} ${COPY_PASSWORD_HINT}`,
        })
      }

      setDrawer(null)
      await loadUsers()
      await loadAssignations()
    } catch (error) {
      setFeedback({
        type: 'danger',
        message: extractErrorMessage(error, 'No fue posible guardar el usuario.'),
      })
    }
  }

  const handleAssignStudy = async (user, studyId) => {
    setFeedback({ type: null, message: '' })

    try {
      const response = await setUserStudy(user.id, studyId)
      const { currentStudy } = response.data
      setUsers(current =>
        current.map(item => (item.id === user.id ? { ...item, currentStudy } : item))
      )
      setFeedback({
        type: 'success',
        message: `${personName(user)} ahora trabaja en ${currentStudy.name} (${currentStudy.year}).`,
      })
    } catch (error) {
      setFeedback({
        type: 'danger',
        message: extractErrorMessage(error, 'No fue posible asignar el estudio.'),
      })
    }
  }

  const handleToggleUserActive = async user => {
    const nextActive = user.active === false
    if (
      !nextActive &&
      !window.confirm('La cuenta no podrá ingresar. Sus tests seguirán en reportes.')
    ) {
      return
    }

    setFeedback({ type: null, message: '' })

    try {
      const response = await setUserActive(user.id, nextActive)
      const updated = response && response.data ? response.data : null
      setUsers(current =>
        current.map(item =>
          item.id === user.id ? { ...item, active: updated ? updated.active : nextActive } : item
        )
      )
      setFeedback({
        type: 'success',
        message: nextActive
          ? `Cuenta de ${personName(user)} activada.`
          : `Cuenta de ${personName(user)} desactivada.`,
      })
    } catch (error) {
      setFeedback({
        type: 'danger',
        message: extractErrorMessage(error, 'No fue posible cambiar el estado de la cuenta.'),
      })
    }
  }

  const handleResetPassword = async user => {
    setFeedback({ type: null, message: '' })

    try {
      const response = await resetUserPassword(user.id)
      const temporaryPassword = response && response.data ? response.data.temporaryPassword : ''
      setFeedback({
        type: 'success',
        message: temporaryPassword
          ? `Contraseña de ${personName(user)}: ${temporaryPassword} ${COPY_PASSWORD_HINT}`
          : `Contraseña creada para ${personName(user)}.`,
      })
    } catch (error) {
      setFeedback({
        type: 'danger',
        message: extractErrorMessage(error, 'No fue posible restablecer la contraseña.'),
      })
    }
  }

  const handleCreateAssignation = async event => {
    event.preventDefault()
    setFeedback({ type: null, message: '' })

    try {
      // The API rejects empty optional targets, so only send the ones given.
      await createAssignation({
        user_id: assignationForm.user_id,
        assignation_type_id: assignationForm.assignation_type_id,
        ...(assignationForm.school_id ? { school_id: assignationForm.school_id } : {}),
        ...(assignationForm.student_rut.trim() ? { student_rut: assignationForm.student_rut } : {}),
      })
      setDrawer(null)
      setFeedback({
        type: 'success',
        message: 'Asignación creada.',
      })
      await loadAssignations()
    } catch (error) {
      setFeedback({
        type: 'danger',
        message: extractErrorMessage(error, 'No fue posible crear la asignación.'),
      })
    }
  }

  const handleDeleteAssignation = async assignationId => {
    setFeedback({ type: null, message: '' })

    try {
      await deleteAssignation(assignationId)
      setFeedback({
        type: 'success',
        message: 'Asignación eliminada.',
      })
      await loadAssignations()
    } catch (error) {
      setFeedback({
        type: 'danger',
        message: extractErrorMessage(error, 'No fue posible eliminar la asignación.'),
      })
    }
  }

  const handleBackupFile = async event => {
    const [file] = event.target.files || []
    if (!file) {
      return
    }

    try {
      const rawText = await file.text()
      const parsed = JSON.parse(rawText)

      if (!Array.isArray(parsed)) {
        throw new Error('Formato invalido')
      }

      const studentIds = Array.from(
        new Set(
          parsed
            .filter(test => Array.isArray(test) && test[0])
            .map(test => test[0].student_id)
            .filter(studentId => studentId != null && studentId !== '')
            .map(String)
        )
      )
      const missingStudentIds = studentIds.filter(
        studentId => !students.some(student => String(student.id) === studentId)
      )
      let backupStudents = students

      if (missingStudentIds.length > 0) {
        backupStudents = await loadAllPages(listStudents)
      }

      const parsedRows = parsed
        .map((test, index) => {
          if (!Array.isArray(test) || !test[0] || !test[1]) {
            return {
              index,
              isValid: false,
              error: 'no tiene el formato de un test.',
            }
          }

          const info = test[0]
          const instrument = instruments.find(item => String(item.id) === String(info.instrument))
          const student = backupStudents.find(item => String(item.id) === String(info.student_id))
          const evaluator = users.find(item => String(item.id) === String(info.user_id))

          return {
            index,
            raw: test,
            isValid: true,
            instrumentId: info.instrument,
            instrumentName: instrument ? instrument.name : `Instrumento #${info.instrument || '?'}`,
            studentId: info.student_id,
            studentName: student
              ? `${student.name} ${student.surname} (${student.rut})`
              : `Alumno #${info.student_id || '?'}`,
            evaluatorName: evaluator
              ? `${evaluator.name || ''} ${evaluator.surname || ''}`.trim() || evaluator.email
              : info.user_id
              ? `Usuario #${info.user_id}`
              : 'Sin evaluador identificado',
            testDate: info.date || '',
          }
        })

      const invalidRows = parsedRows.filter(row => !row.isValid)
      setBackupImportFileName(file.name)
      setBackupImportRows(parsedRows.filter(row => row.isValid))
      setBackupImportErrors(
        invalidRows.map(row => `Registro ${row.index + 1}: ${row.error}`)
      )

      if (invalidRows.length === 0) {
        setFeedback({
          type: 'info',
          message: `Respaldo ${file.name} cargado con ${parsedRows.length} tests listos para revisar.`,
        })
      }
    } catch (_error) {
      setBackupImportFileName(file.name)
      setBackupImportRows([])
      setBackupImportErrors([
        'No fue posible leer el archivo. Usa un respaldo descargado desde la app.',
      ])
    }
  }

  const handleSubmitBackup = async () => {
    if (!backupStudyId) {
      setFeedback({
        type: 'warning',
        message: 'Elige el estudio de destino antes de guardar el respaldo.',
      })
      return
    }

    if (backupImportRows.length === 0 || backupImportErrors.length > 0) {
      setFeedback({
        type: 'warning',
        message: 'Carga un respaldo sin problemas antes de guardarlo.',
      })
      return
    }

    setIsSubmittingBackup(true)
    setFeedback({ type: null, message: '' })

    let updatedCounter = 0
    let createdCounter = 0
    let start = 0
    const batchSize = 30

    try {
      while (start < backupImportRows.length) {
        const slice = backupImportRows.slice(start, start + batchSize).map(row => row.raw)
        const response = await fetch(`${process.env.REACT_APP_API_URL}/newevaluation`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            ...authHeaders(),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            studyId: backupStudyId,
            instruments: slice,
          }),
        })

        if (!response.ok) {
          throw new Error(`Fallo el envio del lote ${Math.floor(start / batchSize) + 1}.`)
        }

        const batchResult = await response.json()
        updatedCounter += Number(batchResult.updatedCounter || 0)
        createdCounter += Number(batchResult.createdCounter || 0)
        start += batchSize
      }

      setFeedback({
        type: 'success',
        message: `Respaldo importado: ${createdCounter} tests creados y ${updatedCounter} actualizados.`,
      })
      setBackupImportRows([])
      setBackupImportErrors([])
      setBackupImportFileName('')
    } catch (error) {
      setFeedback({
        type: 'danger',
        message: extractErrorMessage(error, 'No fue posible guardar el respaldo.'),
      })
    } finally {
      setIsSubmittingBackup(false)
    }
  }

  const feedbackAlert = feedback.type ? (
    <div className={`alert alert-${feedback.type} admin-feedback`} role="alert">
      <div>{feedback.message}</div>
      <button
        type="button"
        className="btn-close"
        aria-label="Cerrar aviso"
        onClick={() => setFeedback({ type: null, message: '' })}
      />
    </div>
  ) : null

  const renderDrawer = () => {
    switch (drawer) {
      case 'study':
        return {
          title: editingStudyId ? 'Editar estudio' : 'Crear estudio',
          form: (
            <StudyForm
              form={studyForm}
              isEditing={Boolean(editingStudyId)}
              onChange={setField(setStudyForm)}
              onSubmit={handleStudySubmit}
              onClose={closeDrawer}
            />
          ),
        }
      case 'openMoment': {
        const closesLast =
          lastMoment && momentForm.begin > toDateInputValue(lastMoment.begin)
        return {
          title: 'Abrir nuevo momento',
          subtitle: selectedStudy ? selectedStudy.name : '',
          form: (
            <OpenMomentForm
              begin={momentForm.begin}
              closing={
                closesLast
                  ? { number: lastMoment.number, until: shiftDate(momentForm.begin, -1) }
                  : null
              }
              onChange={begin => setMomentForm(current => ({ ...current, begin }))}
              onSubmit={handleAppendMoment}
              onClose={closeDrawer}
            />
          ),
        }
      }
      case 'editMoment':
        return {
          title: 'Editar fechas del momento',
          subtitle: selectedStudy ? selectedStudy.name : '',
          form: (
            <EditMomentForm
              form={editingMomentForm}
              onChange={setField(setEditingMomentForm)}
              onSubmit={handleMomentUpdate}
              onClose={closeDrawer}
            />
          ),
        }
      case 'school':
        return {
          title: editingSchoolId ? 'Editar colegio' : 'Crear colegio',
          form: (
            <SchoolForm
              form={schoolForm}
              communes={knownOptions(schools, 'commune_id', 'commune_name')}
              isEditing={Boolean(editingSchoolId)}
              onChange={setField(setSchoolForm)}
              onSubmit={handleSchoolSubmit}
              onClose={closeDrawer}
            />
          ),
        }
      case 'course':
        return {
          title: editingCourseId ? 'Editar curso' : 'Crear curso',
          form: (
            <CourseForm
              form={courseForm}
              schools={schools}
              isEditing={Boolean(editingCourseId)}
              onChange={setField(setCourseForm)}
              onSubmit={handleCourseSubmit}
              onClose={closeDrawer}
            />
          ),
        }
      case 'student':
        return {
          title: editingStudentId ? 'Editar alumno' : 'Crear alumno',
          subtitle: selectedSchool ? selectedSchool.name : '',
          form: (
            <StudentForm
              form={studentForm}
              courses={filteredCourses}
              isEditing={Boolean(editingStudentId)}
              onChange={setField(setStudentForm)}
              onSubmit={handleStudentSubmit}
              onClose={closeDrawer}
            />
          ),
        }
      case 'studentImport':
        return {
          title: 'Importar alumnos',
          subtitle:
            selectedCourse && selectedSchool
              ? `${courseName(selectedCourse)}, ${selectedSchool.name}`
              : '',
          form: (
            <StudentImportForm
              fileName={studentImportFileName}
              rows={studentImportRows}
              errors={studentImportErrors}
              isImporting={isImportingStudents}
              onFile={handleStudentImportFile}
              onImport={handleStudentImport}
              onClose={closeDrawer}
            />
          ),
        }
      case 'user':
        return {
          title: editingUserId ? 'Editar usuario' : 'Crear usuario',
          form: (
            <UserForm
              form={userForm}
              roles={userRoles}
              isEditing={Boolean(editingUserId)}
              onChange={setField(setUserForm)}
              onSubmit={handleUserSubmit}
              onClose={closeDrawer}
            />
          ),
        }
      case 'assignation':
        return {
          title: 'Crear asignación',
          form: (
            <AssignationForm
              form={assignationForm}
              users={users}
              schools={schools}
              types={knownOptions(assignations, 'assignation_type_id', 'assignation_type_name')}
              onChange={setField(setAssignationForm)}
              onSubmit={handleCreateAssignation}
              onClose={closeDrawer}
            />
          ),
        }
      default:
        return {}
    }
  }

  const drawerContent = renderDrawer()

  return (
    <div className="admin-panel">
      <AdminNav active={activeModule} onChange={changeModule} />

      <main className="admin-content">
        {drawer ? null : feedbackAlert}

        {activeModule === 'users' ? (
          <UsersSection
            users={users}
            studies={studies}
            isLoading={isLoadingUsers && users.length === 0}
            onCreate={startUserCreate}
            onEdit={startUserEdit}
            onAssignStudy={handleAssignStudy}
            onResetPassword={handleResetPassword}
            onShowTests={showUserTests}
            onToggleActive={handleToggleUserActive}
          />
        ) : null}

        {activeModule === 'studies' ? (
          <StudiesSection
            studies={studies}
            selectedStudyId={selectedStudyId}
            moments={numberedMoments}
            isLoadingStudies={isLoadingStudies && studies.length === 0}
            isLoadingMoments={isLoadingMoments}
            onSelect={setSelectedStudyId}
            onCreate={startStudyCreate}
            onEdit={startStudyEdit}
            onOpenMoment={startMomentOpen}
            onEditMoment={startMomentEdit}
          />
        ) : null}

        {activeModule === 'structure' ? (
          <StructureSection
            schools={schools}
            selectedSchool={selectedSchool}
            courses={filteredCourses}
            selectedCourse={selectedCourse}
            students={filteredStudents}
            isLoadingSchools={isLoadingSchools && schools.length === 0}
            isLoadingCourses={isLoadingCourses && filteredCourses.length === 0}
            isLoadingStudents={isLoadingStudents && filteredStudents.length === 0}
            onSelectSchool={setSelectedSchoolId}
            onCreateSchool={startSchoolCreate}
            onEditSchool={startSchoolEdit}
            onSelectCourse={setSelectedCourseId}
            onCreateCourse={startCourseCreate}
            onEditCourse={startCourseEdit}
            onCreateStudent={startStudentCreate}
            onImportStudents={startStudentImport}
            onEditStudent={startStudentEdit}
          />
        ) : null}

        {activeModule === 'assignations' ? (
          <AssignationsSection
            assignations={assignations}
            isLoading={isLoadingAssignations && assignations.length === 0}
            onCreate={startAssignationCreate}
            onDelete={handleDeleteAssignation}
          />
        ) : null}

        {activeModule === 'evaluatorTests' ? (
          <EvaluatorTestsPanel studies={studies} schools={schools} evaluator={testsOwner} />
        ) : null}

        {activeModule === 'notifications' ? <NotificationRecipientsPanel /> : null}

        {activeModule === 'backup' ? (
          <BackupSection
            studies={studies}
            studyId={backupStudyId}
            fileName={backupImportFileName}
            rows={backupImportRows}
            errors={backupImportErrors}
            isSubmitting={isSubmittingBackup}
            onStudyChange={setBackupStudyId}
            onFile={handleBackupFile}
            onSubmit={handleSubmitBackup}
          />
        ) : null}
      </main>

      <AdminDrawer
        open={Boolean(drawer)}
        title={drawerContent.title}
        subtitle={drawerContent.subtitle}
        onClose={closeDrawer}
      >
        {feedbackAlert}
        {drawerContent.form}
      </AdminDrawer>
    </div>
  )
}

export default AdminV1Panel
