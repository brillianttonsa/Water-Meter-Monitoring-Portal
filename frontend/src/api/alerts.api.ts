import { api } from './axios'
import type { Alert } from '../types/alert.types'

/** Fetches all current server-derived leak, offline, and low-balance alerts. */
export async function getAlerts(): Promise<Alert[]> { 
    const response = await api.get<Alert[]>('/alerts'); 
    return response.data 
}
