import { http } from '../../../shared/api'

/** POST /api/auth/login -> AuthResponse { token, tokenType, expiresIn, user } */
export async function login({ email, password }) {
  const { data } = await http.post('/auth/login', { email: email.trim(), password }, { skipAuth: true })
  return data
}

/** POST /api/auth/register -> AuthResponse. Solo roles CUSTOMER o SELLER. */
export async function register({ name, lastName, email, password, phone, role }) {
  const { data } = await http.post(
    '/auth/register',
    {
      name: name.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
      password,
      phone: phone?.trim() || null,
      role,
    },
    { skipAuth: true },
  )
  return data
}
