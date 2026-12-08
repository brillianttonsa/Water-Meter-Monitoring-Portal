import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createTopup } from '../api/meters.api'

/** Performs a top-up then invalidates meter and alert data that depend on its balance. */
export function useTopup(id: string) { 
    const queryClient = useQueryClient(); 
    return useMutation({ 
        mutationFn: (amount: string) => createTopup(id, amount), 
        onSuccess: async () => { 
            await Promise.all([queryClient.invalidateQueries({ queryKey: ['meter', id] }), 
            queryClient.invalidateQueries({ queryKey: ['meters'] }), 
            queryClient.invalidateQueries({ queryKey: ['alerts'] })]) 
        } 
    }) 
}
