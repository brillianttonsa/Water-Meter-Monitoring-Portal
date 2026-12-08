import { useQuery } from '@tanstack/react-query'
import { getMeter } from '../api/meters.api'

/** Loads the backend detail record for the specified meter id. */
export function useMeterDetails(id: string) { 
    return useQuery({ 
        queryKey: ['meter', id], 
        queryFn: () => getMeter(id), 
        enabled: Boolean(id) 
    }) 
}
