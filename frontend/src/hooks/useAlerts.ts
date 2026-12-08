import { useQuery } from '@tanstack/react-query'
import { getAlerts } from '../api/alerts.api'

/** Loads current monitoring alerts, refreshing after the configured query stale time. */
export function useAlerts() { 
    return useQuery({ queryKey: ['alerts'], 
        queryFn: getAlerts }) 
}
