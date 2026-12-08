/** Formats an amount as Tanzanian shillings without relying on browser locale defaults. */
export function formatCurrency(value: string | number): string { 
    return new Intl.NumberFormat('en-TZ', { style: 'currency', currency: 'TZS', maximumFractionDigits: 0 }).format(Number(value)) 
}

/** Formats numeric litre values compactly while retaining meaningful decimal values. */
export function formatLitres(value: string | number | null): string { 
    return value === null ? '—' : `${new Intl.NumberFormat('en-TZ', { maximumFractionDigits: 1 }).format(Number(value))} L` 
}

/** Presents an API timestamp in a readable East Africa-oriented date and time form. */
export function formatDateTime(value: string | null): string { 
    return value === null ? 'No reading received' : new Intl.DateTimeFormat('en-TZ', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Dar_es_Salaam' }).format(new Date(value)) 
}
/** Converts a Date to the YYYY-MM-DD API date format. */
export function toApiDate(value: Date): string { return value.toISOString().slice(0, 10) }
/** Produces an explanatory UI message from Axios or generic errors. */
export function getErrorMessage(error: unknown): string { 
    if (typeof error === 'object' && error !== null && 'response' in error) { 
        const response = error.response as { data?: { message?: string | string[] } }; 
        const message = response.data?.message; 
        return Array.isArray(message) ? message.join(', ') : message ?? 'The request could not be completed.' 
    } 
    return error instanceof Error ? error.message : 'Something went wrong. Please try again.' 
}
