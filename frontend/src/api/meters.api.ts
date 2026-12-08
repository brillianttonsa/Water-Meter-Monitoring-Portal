import { api } from './axios'
import type { ConsumptionPoint, MeterDetails, MeterListResponse, MeterQueryParams } from '../types/meter.types'
/** Fetches backend-paginated meters with the supported search and status filters. */
export async function getMeters(params: MeterQueryParams): Promise<MeterListResponse> { 
    const response = await api.get<MeterListResponse>('/meters', { params }); 
    return response.data 
}
/** Fetches the full detail record and financial totals for one meter. */
export async function getMeter(id: string): Promise<MeterDetails> { 
    const response = await api.get<MeterDetails>(`/meters/${id}`); 
    return response.data 
}
/** Fetches server-calculated daily consumption over an inclusive date range. */
export async function getConsumption(id: string, from: string, to: string): Promise<ConsumptionPoint[]> { 
    const response = await api.get<ConsumptionPoint[]>(`/meters/${id}/consumption`, { params: { from, to } }); 
    return response.data 
}
/** Adds a validated positive TZS top-up and returns the backend's new balance. */
export async function createTopup(id: string, amount: string): Promise<{ newBalance: number }> { 
    const response = await api.post<{ newBalance: number }>(`/meters/${id}/topups`, { amount }); 
    return response.data 
}
