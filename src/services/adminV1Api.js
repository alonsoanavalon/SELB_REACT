import axios from 'axios'

const getBaseUrl = () => `${process.env.REACT_APP_API_URL}/api/admin/v1`

const withParams = params => ({
  params,
  withCredentials: true,
})

export const listStudies = async params => {
  const response = await axios.get(`${getBaseUrl()}/studies`, withParams(params))
  return response.data
}

export const createStudy = async payload => {
  const response = await axios.post(`${getBaseUrl()}/studies`, payload, {
    withCredentials: true,
  })
  return response.data
}

export const updateStudy = async (studyId, payload) => {
  const response = await axios.put(`${getBaseUrl()}/studies/${studyId}`, payload, {
    withCredentials: true,
  })
  return response.data
}

export const listStudyMoments = async (studyId, params) => {
  const response = await axios.get(
    `${getBaseUrl()}/studies/${studyId}/moments`,
    withParams(params)
  )
  return response.data
}

export const createStudyMoment = async (studyId, payload) => {
  const response = await axios.post(
    `${getBaseUrl()}/studies/${studyId}/moments`,
    payload,
    {
      withCredentials: true,
    }
  )
  return response.data
}

export const updateMoment = async (momentId, payload) => {
  const response = await axios.put(`${getBaseUrl()}/moments/${momentId}`, payload, {
    withCredentials: true,
  })
  return response.data
}

export const listSchools = async params => {
  const response = await axios.get(`${getBaseUrl()}/schools`, withParams(params))
  return response.data
}

export const createSchool = async payload => {
  const response = await axios.post(`${getBaseUrl()}/schools`, payload, {
    withCredentials: true,
  })
  return response.data
}

export const updateSchool = async (schoolId, payload) => {
  const response = await axios.put(`${getBaseUrl()}/schools/${schoolId}`, payload, {
    withCredentials: true,
  })
  return response.data
}

export const listCourses = async params => {
  const response = await axios.get(`${getBaseUrl()}/courses`, withParams(params))
  return response.data
}

export const createCourse = async payload => {
  const response = await axios.post(`${getBaseUrl()}/courses`, payload, {
    withCredentials: true,
  })
  return response.data
}

export const updateCourse = async (courseId, payload) => {
  const response = await axios.put(`${getBaseUrl()}/courses/${courseId}`, payload, {
    withCredentials: true,
  })
  return response.data
}

export const listStudents = async params => {
  const response = await axios.get(`${getBaseUrl()}/students`, withParams(params))
  return response.data
}

export const createStudent = async payload => {
  const response = await axios.post(`${getBaseUrl()}/students`, payload, {
    withCredentials: true,
  })
  return response.data
}

export const updateStudent = async (studentId, payload) => {
  const response = await axios.put(`${getBaseUrl()}/students/${studentId}`, payload, {
    withCredentials: true,
  })
  return response.data
}

export const transferStudent = async (studentId, payload) => {
  const response = await axios.patch(`${getBaseUrl()}/students/${studentId}/transfer`, payload, {
    withCredentials: true,
  })
  return response.data
}

export const listUsers = async params => {
  const response = await axios.get(`${getBaseUrl()}/users`, withParams(params))
  return response.data
}

export const createUser = async payload => {
  const response = await axios.post(`${getBaseUrl()}/users`, payload, {
    withCredentials: true,
  })
  return response.data
}

export const updateUser = async (userId, payload) => {
  const response = await axios.put(`${getBaseUrl()}/users/${userId}`, payload, {
    withCredentials: true,
  })
  return response.data
}

export const patchUserStatus = async (userId, payload) => {
  const response = await axios.patch(`${getBaseUrl()}/users/${userId}/status`, payload, {
    withCredentials: true,
  })
  return response.data
}

export const setUserStudy = async (userId, studyId) => {
  const response = await axios.patch(
    `${getBaseUrl()}/users/${userId}/study`,
    { studyId },
    {
      withCredentials: true,
    }
  )
  return response.data
}

export const setUserActive = async (userId, active) => {
  const response = await axios.patch(
    `${getBaseUrl()}/users/${userId}/active`,
    { active },
    {
      withCredentials: true,
    }
  )
  return response.data
}

export const resetUserPassword = async userId => {
  const response = await axios.post(
    `${getBaseUrl()}/users/${userId}/reset-password`,
    {},
    {
      withCredentials: true,
    }
  )
  return response.data
}

export const listAssignations = async params => {
  const response = await axios.get(`${getBaseUrl()}/assignations`, withParams(params))
  return response.data
}

export const createAssignation = async payload => {
  const response = await axios.post(`${getBaseUrl()}/assignations`, payload, {
    withCredentials: true,
  })
  return response.data
}

export const deleteAssignation = async assignationId => {
  const response = await axios.delete(`${getBaseUrl()}/assignations/${assignationId}`, {
    withCredentials: true,
  })
  return response.data
}

// INSTR-002 Fase B — codificación de Wally Niños/Niñas.
const wallyCodingUrl = () => `${getBaseUrl()}/coding/wally-original`

export const getWallyCodingCatalog = async () => {
  const response = await axios.get(`${wallyCodingUrl()}/catalog`, { withCredentials: true })
  return response.data
}

export const listWallyCodingEvaluations = async params => {
  const response = await axios.get(`${wallyCodingUrl()}/evaluations`, withParams(params))
  return response.data
}

export const getWallyCodingEvaluation = async instrumentListId => {
  const response = await axios.get(`${wallyCodingUrl()}/evaluations/${instrumentListId}`, {
    withCredentials: true,
  })
  return response.data
}

export const saveWallyCodingEvaluation = async (instrumentListId, payload) => {
  const response = await axios.put(`${wallyCodingUrl()}/evaluations/${instrumentListId}`, payload, {
    withCredentials: true,
  })
  return response.data
}

export const getEvaluatorTestsSummary = async filters => {
  const response = await axios.get(
    `${getBaseUrl()}/evaluator-tests/summary`,
    withParams(filters)
  )
  return response.data
}

export const listEvaluatorTests = async filters => {
  const response = await axios.get(`${getBaseUrl()}/evaluator-tests`, withParams(filters))
  return response.data
}

// estudio-y-avisos S5 — destinatarios de los avisos por correo.
const recipientsUrl = () => `${getBaseUrl()}/notification-recipients`

export const listNotificationRecipients = async () => {
  const response = await axios.get(recipientsUrl(), { withCredentials: true })
  return response.data
}

export const addNotificationRecipient = async email => {
  const response = await axios.post(recipientsUrl(), { email }, { withCredentials: true })
  return response.data
}

export const setNotificationRecipientActive = async (recipientId, active) => {
  const response = await axios.patch(
    `${recipientsUrl()}/${recipientId}/active`,
    { active },
    { withCredentials: true }
  )
  return response.data
}

export const removeNotificationRecipient = async recipientId => {
  const response = await axios.delete(`${recipientsUrl()}/${recipientId}`, {
    withCredentials: true,
  })
  return response.data
}

export const sendNotificationTestEmail = async () => {
  const response = await axios.post(`${recipientsUrl()}/test`, {}, { withCredentials: true })
  return response.data
}
