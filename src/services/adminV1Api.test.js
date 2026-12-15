import axios from 'axios'
import {
  addNotificationRecipient,
  listNotificationRecipients,
  removeNotificationRecipient,
  sendNotificationTestEmail,
  setNotificationRecipientActive,
  setUserActive,
  setUserStudy,
} from './adminV1Api'

jest.mock('axios')

beforeEach(() => {
  jest.resetAllMocks()
  process.env.REACT_APP_API_URL = 'https://api.example.test'
})

test('setUserActive patches the account state and returns the API body', async () => {
  axios.patch.mockResolvedValue({ data: { data: { id: 7, active: false }, error: null } })

  const result = await setUserActive(7, false)

  expect(axios.patch).toHaveBeenCalledWith(
    'https://api.example.test/api/admin/v1/users/7/active',
    { active: false },
    { withCredentials: true }
  )
  expect(result).toEqual({ data: { id: 7, active: false }, error: null })
})

test('setUserStudy patches the study of the user', async () => {
  axios.patch.mockResolvedValue({ data: { data: { changed: true }, error: null } })
  await setUserStudy(7, 2)
  expect(axios.patch).toHaveBeenCalledWith(
    'https://api.example.test/api/admin/v1/users/7/study',
    { studyId: 2 },
    { withCredentials: true }
  )
})

describe('notification recipients', () => {
  const base = 'https://api.example.test/api/admin/v1/notification-recipients'

  test('list, add, toggle, remove and test call the expected endpoints', async () => {
    axios.get.mockResolvedValue({ data: { data: [], error: null } })
    axios.post.mockResolvedValue({ data: { data: { sent: true, skipped: null }, error: null } })
    axios.patch.mockResolvedValue({ data: { data: { id: 3, active: false }, error: null } })
    axios.delete.mockResolvedValue({ data: { data: { id: 3 }, error: null } })

    await listNotificationRecipients()
    expect(axios.get).toHaveBeenCalledWith(base, { withCredentials: true })

    await addNotificationRecipient('maca@example.test')
    expect(axios.post).toHaveBeenCalledWith(base, { email: 'maca@example.test' }, { withCredentials: true })

    const toggled = await setNotificationRecipientActive(3, false)
    expect(axios.patch).toHaveBeenCalledWith(`${base}/3/active`, { active: false }, { withCredentials: true })
    expect(toggled).toEqual({ data: { id: 3, active: false }, error: null })

    await removeNotificationRecipient(3)
    expect(axios.delete).toHaveBeenCalledWith(`${base}/3`, { withCredentials: true })

    const test = await sendNotificationTestEmail()
    expect(axios.post).toHaveBeenLastCalledWith(`${base}/test`, {}, { withCredentials: true })
    expect(test.data).toEqual({ sent: true, skipped: null })
  })
})
