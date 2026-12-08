import { api } from './axios'

export interface StaffIdentity {
  id: string
  username: string
}

export const STAFF_QUERY_KEY = ['auth', 'me'] as const

export async function getCurrentStaff(): Promise<StaffIdentity> {
  const response = await api.get<{ staff: StaffIdentity }>('/auth/me')
  return response.data.staff
}

export async function loginStaff(
  username: string,
  password: string,
): Promise<StaffIdentity> {
  const response = await api.post<{ staff: StaffIdentity }>('/auth/login', {
    username,
    password,
  })
  return response.data.staff
}

export async function logoutStaff(): Promise<void> {
  await api.post('/auth/logout')
}
