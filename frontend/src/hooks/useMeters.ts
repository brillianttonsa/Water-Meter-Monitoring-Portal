import { useQuery } from '@tanstack/react-query'
import { getMeters } from '../api/meters.api'
import type { MeterQueryParams } from '../types/meter.types'

/** Loads a page of meters and caches it by its exact backend query parameters. */
export function useMeters(params: MeterQueryParams) { 
    return useQuery({ 
        queryKey: ['meters', params], 
        queryFn: () => getMeters(params), 
        placeholderData: (previous) => previous 
    }) 
}
