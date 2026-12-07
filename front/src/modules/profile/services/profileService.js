import { http } from '../../../shared/api'

/** GET /api/users/me */
export async function getProfile(_params, { signal } = {}) {
  const { data } = await http.get('/users/me', { signal })
  return data
}

/** PUT /api/users/me -> { data: UserResponse, message } */
export async function updateProfile({ name, lastName, phone }) {
  return http.put('/users/me', { name: name.trim(), lastName: lastName.trim(), phone: phone?.trim() || null })
}

/** PATCH /api/users/me/password -> { message } */
export async function changePassword({ currentPassword, newPassword }) {
  return http.patch('/users/me/password', { currentPassword, newPassword })
}
