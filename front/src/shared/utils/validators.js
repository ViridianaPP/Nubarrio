/**
 * Reglas de validación equivalentes a las del back (ValidationPatterns y DTOs).
 * Cada regla recibe el valor y devuelve un mensaje de error o null.
 */
export const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/
export const PHONE_REGEX = /^(\d{10})?$/
// Formato razonable de correo (el back usa @Email de Jakarta).
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const MESSAGES = Object.freeze({
  password: 'La contraseña debe tener entre 8 y 64 caracteres e incluir al menos una letra y un número',
  phone: 'El teléfono debe tener 10 dígitos',
  email: 'El correo no tiene un formato válido',
})

export const rules = {
  required: (message) => (value) => (String(value ?? '').trim() ? null : message),
  maxLength: (max, message) => (value) => (String(value ?? '').trim().length > max ? message : null),
  email: () => (value) => (!value || EMAIL_REGEX.test(String(value).trim()) ? null : MESSAGES.email),
  password: () => (value) => (!value || PASSWORD_REGEX.test(value) ? null : MESSAGES.password),
  phone: () => (value) => (PHONE_REGEX.test(String(value ?? '').trim()) ? null : MESSAGES.phone),
  oneOf: (options, message) => (value) => (options.includes(value) ? null : message),
  matches: (field, message) => (value, values) => (value === values[field] ? null : message),
}

/**
 * Valida un objeto con un esquema { campo: [regla, ...] }.
 * Devuelve { campo: mensaje } solo con los campos inválidos (primer error de cada uno).
 */
export function validate(values, schema) {
  const errors = {}
  for (const [field, fieldRules] of Object.entries(schema)) {
    for (const rule of fieldRules) {
      const message = rule(values[field], values)
      if (message) {
        errors[field] = message
        break
      }
    }
  }
  return errors
}

/** Reglas comunes de datos personales, compartidas por registro, usuarios y perfil. */
export const personSchema = {
  name: [rules.required('El nombre es obligatorio'), rules.maxLength(80, 'El nombre no debe exceder 80 caracteres')],
  lastName: [
    rules.required('Los apellidos son obligatorios'),
    rules.maxLength(80, 'Los apellidos no deben exceder 80 caracteres'),
  ],
  phone: [rules.phone()],
}

export const emailRules = [
  rules.required('El correo es obligatorio'),
  rules.email(),
  rules.maxLength(120, 'El correo no debe exceder 120 caracteres'),
]

export const newPasswordRules = [rules.required('La contraseña es obligatoria'), rules.password()]
