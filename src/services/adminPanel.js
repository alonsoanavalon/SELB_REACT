import { ROLES } from '../components/constants'
import { isRole } from './currentUser'

// Moments without an end are stored with this date.
export const OPEN_ENDED_DATE = '2100-01-01'

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

const ROLE_LABELS = [
  [ROLES.ADMIN, 'Admin'],
  [ROLES.EVALUATOR, 'Evaluador'],
  [ROLES.TEACHER, 'Profesor'],
  [ROLES.PARENT, 'Apoderado'],
]

export const USER_TABS = [
  { id: 'team', label: 'Equipo' },
  { id: 'parents', label: 'Apoderados' },
  { id: 'teachers', label: 'Profesores' },
  { id: 'all', label: 'Todos' },
]

const dayPart = value => String(value || '').slice(0, 10)

const localToday = () => {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-')
}

// '2026-08-01' -> '1 ago 2026'
export const formatDay = value => {
  const day = dayPart(value)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return day
  const [year, month, date] = day.split('-').map(Number)
  return `${date} ${MONTHS[month - 1]} ${year}`
}

export const formatMomentEnd = value =>
  dayPart(value) >= OPEN_ENDED_DATE ? 'sin término' : formatDay(value)

const momentStatus = (moment, today) => {
  if (dayPart(moment.begin) > today) return 'Próximo'
  if (dayPart(moment.until) < today) return 'Cerrado'
  return 'Vigente'
}

// Moments have no name: they are numbered by start date, newest first.
export const numberMoments = (moments, today = localToday()) =>
  [...moments]
    .sort((left, right) => dayPart(left.begin).localeCompare(dayPart(right.begin)))
    .map((moment, index) => ({
      ...moment,
      number: index + 1,
      status: momentStatus(moment, today),
    }))
    .reverse()

export const roleLabel = role => {
  const known = ROLE_LABELS.find(([value]) => isRole(role, value))
  return known ? known[1] : role || '-'
}

export const personName = user =>
  `${user.name || ''} ${user.surname || ''}`.trim() || user.email || `Cuenta ${user.id}`

// Unknown roles belong to the team so that no account is ever hidden.
const userTab = user => {
  if (isRole(user.role, ROLES.PARENT)) return 'parents'
  if (isRole(user.role, ROLES.TEACHER)) return 'teachers'
  return 'team'
}

const plain = value =>
  String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

const plainRut = value => plain(value).replace(/[^0-9k]/g, '')

export const filterUsers = (users, { tab = 'all', status = 'all', search = '' } = {}) => {
  const text = plain(search).trim()
  // Only a search that looks like a RUT is compared with RUTs.
  const rut = /^[\d.\-\s]+k?$/.test(text) ? plainRut(text) : ''

  return users.filter(user => {
    if (tab !== 'all' && userTab(user) !== tab) return false
    if (status !== 'all' && (status === 'active') !== (user.active !== false)) return false
    if (!text) return true
    return (
      plain(`${user.name || ''} ${user.surname || ''} ${user.email || ''}`).includes(text) ||
      (rut !== '' && plainRut(user.rut).includes(rut))
    )
  })
}

// Distinct {id, name} pairs already in use, to explain the numeric fields.
export const knownOptions = (rows, idKey, nameKey) => {
  const found = new Map()
  rows.forEach(row => {
    if (row[idKey] && row[nameKey]) found.set(String(row[idKey]), row[nameKey])
  })
  return Array.from(found, ([id, name]) => ({ id, name })).sort((left, right) =>
    left.name.localeCompare(right.name)
  )
}
