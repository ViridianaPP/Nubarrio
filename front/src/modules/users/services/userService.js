import { http } from '../../../shared/api'

const toPayload = ({ name, lastName, email, phone, role, password }) => ({
  name: name.trim(),
  lastName: lastName.trim(),
  email: email.trim(),
  phone: phone?.trim() || null,
  role,
  ...(password !== undefined && { password }),
})

/**
 * GET /api/users -> PageResponse<UserResponse>
 * Filtros opcionales: search (nombre o correo), role y active.
 */
export async function listUsers({ page = 0, size = 10, search, role, active }, { signal } = {}) {
  const params = { page, size }
  if (search?.trim()) params.search = search.trim()
  if (role) params.role = role
  if (active !== undefined && active !== null && active !== '') params.active = active
  const { data } = await http.get('/users', { params, signal })
  return data
}

/** POST /api/users */
export async function createUser(values) {
  return http.post('/users', toPayload(values))
}

/** PUT /api/users/{id} (sin contraseña) */
export async function updateUser(id, values) {
  return http.put(`/users/${id}`, toPayload({ ...values, password: undefined }))
}

/** PATCH /api/users/{id}/status */
export async function updateUserStatus(id, active) {
  return http.patch(`/users/${id}/status`, { active })
}

/** DELETE /api/users/{id} */
export async function deleteUser(id) {
  return http.delete(`/users/${id}`)
}
