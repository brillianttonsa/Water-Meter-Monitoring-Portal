import type { MonitoringStatus } from './meter.types'
/** A monitoring alert returned by GET /alerts. */
export interface Alert { 
    meterId: string; 
    serialNumber: string; 
    customerName: string; 
    alertType: Exclude<MonitoringStatus, 'ok'>; 
    explanation: string; 
    currentBalance: string | number; 
    lastReadingTimestamp: string | null 
}
