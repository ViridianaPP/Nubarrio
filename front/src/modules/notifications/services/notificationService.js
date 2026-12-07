import { http } from '../../../shared/api'

/** GET /api/notifications?unreadOnly=&page=&size= -> PageResponse<NotificationResponse> */
export async function listNotifications({ unreadOnly = false, page = 0, size = 15 } = {}, { signal } = {}) {
  const { data } = await http.get('/notifications', { params: { unreadOnly, page, size }, signal })
  return data
}

/** GET /api/notifications/unread-count -> { count } */
export async function getUnreadCount({ signal } = {}) {
  const { data } = await http.get('/notifications/unread-count', { signal })
  return Number(data?.count ?? 0)
}

/** PATCH /api/notifications/{id}/read -> NotificationResponse */
export async function markNotificationRead(id) {
  const { data } = await http.patch(`/notifications/${id}/read`)
  return data
}

/** PATCH /api/notifications/read-all -> { count: 0 } y el mensaje con cuántas se marcaron. */
export function markAllNotificationsRead() {
  return http.patch('/notifications/read-all')
}
