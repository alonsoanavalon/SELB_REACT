import {
  filterUsers,
  formatDay,
  formatMomentEnd,
  knownOptions,
  numberMoments,
  roleLabel,
} from './adminPanel'

const users = [
  { id: 1, name: 'Elena', surname: 'Pizarro', email: 'elena@example.test', role: 'Admin', rut: '11111111-1', active: true },
  { id: 2, name: 'Tomás', surname: 'Araya', email: 'tomas@example.test', role: 'Evaluator', rut: '22.222.222-K', active: false },
  { id: 3, name: 'Pía', email: 'pia@example.test', role: 'Parent' },
  { id: 4, name: 'Raúl', email: 'raul@example.test', role: 'Teacher' },
  { id: 5, name: 'Otro', email: 'otro@example.test', role: 'Researcher' },
]
const ids = options => filterUsers(users, options).map(user => user.id)

test('each tab shows its accounts and unknown roles stay with the team', () => {
  expect(ids({ tab: 'team' })).toEqual([1, 2, 5])
  expect(ids({ tab: 'parents' })).toEqual([3])
  expect(ids({ tab: 'teachers' })).toEqual([4])
  expect(ids({ tab: 'all' })).toEqual([1, 2, 3, 4, 5])
})

test('an account without a status counts as active', () => {
  expect(ids({ status: 'active' })).toEqual([1, 3, 4, 5])
  expect(ids({ status: 'inactive' })).toEqual([2])
})

test('searches name, e-mail and RUT ignoring accents, dots and dash', () => {
  expect(ids({ search: ' tomas ar' })).toEqual([2])
  expect(ids({ search: 'PIA@' })).toEqual([3])
  expect(ids({ search: '11.111.111-1' })).toEqual([1])
  expect(ids({ search: '22222222k' })).toEqual([2])
  expect(ids({ search: 'nadie' })).toEqual([])
})

test('numbers moments by start date, newest first, with their status', () => {
  const moments = [
    { id: 8, begin: '2026-08-01T00:00:00.000Z', until: '2100-01-01' },
    { id: 9, begin: '2027-01-01', until: '2100-01-01' },
    { id: 3, begin: '2026-03-02', until: '2026-07-31' },
  ]

  expect(numberMoments(moments, '2026-12-15').map(({ id, number, status }) => [id, number, status])).toEqual([
    [9, 3, 'Próximo'],
    [8, 2, 'Vigente'],
    [3, 1, 'Cerrado'],
  ])
})

test('a moment is still current on its first and last day', () => {
  const [moment] = numberMoments([{ id: 1, begin: '2026-03-02', until: '2026-03-02' }], '2026-03-02')
  expect(moment.status).toBe('Vigente')
})

test('writes dates and roles in plain Spanish', () => {
  expect(formatDay('2026-08-01T00:00:00.000Z')).toBe('1 ago 2026')
  expect(formatMomentEnd('2100-01-01')).toBe('sin término')
  expect(formatMomentEnd('2026-07-31')).toBe('31 jul 2026')
  expect(roleLabel('evaluator')).toBe('Evaluador')
  expect(roleLabel('Researcher')).toBe('Researcher')
})

test('lists each known pair once', () => {
  const rows = [
    { commune_id: 2, commune_name: 'Talca' },
    { commune_id: 1, commune_name: 'Maule' },
    { commune_id: 2, commune_name: 'Talca' },
    { commune_id: 7, commune_name: null },
  ]
  expect(knownOptions(rows, 'commune_id', 'commune_name')).toEqual([
    { id: '1', name: 'Maule' },
    { id: '2', name: 'Talca' },
  ])
})
