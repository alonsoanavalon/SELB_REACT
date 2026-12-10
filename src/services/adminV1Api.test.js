import axios from 'axios'
import { setUserActive } from './adminV1Api'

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
