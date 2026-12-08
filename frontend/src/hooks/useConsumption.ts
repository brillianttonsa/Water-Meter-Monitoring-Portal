import { useQuery } from '@tanstack/react-query'
import { getConsumption } from '../api/meters.api'

/** Loads a meter's server-calculated daily consumption for a selected interval. */
export function useConsumption(id: string, from: string, to: string) { 
    return useQuery({ 
        queryKey: ['meter-consumption', id, from, to], 
        queryFn: () => getConsumption(id, from, to), 
        enabled: Boolean(id && from && to) 
    }) 
}
