/** Monitoring state computed by the backend from readings and balance. */
export type MonitoringStatus = 'ok' | 'low_balance' | 'offline' | 'leak'
/** A meter row returned by the paginated meters endpoint. */
export interface MeterListItem { 
    meterId: string; 
    serialNumber: string; 
    customerName: string; 
    customerId: string; 
    lastReadingTimestamp: string | null; 
    cumulativeReading: string | number | null; 
    currentBalance: string | number; 
    monitoringStatus: MonitoringStatus 
}

/** Backend pagination metadata. */
export interface Pagination { 
    page: number; 
    limit: number; 
    total: number 
}

/** Meters response returned by GET /meters. */
export interface MeterListResponse { 
    data: MeterListItem[]; 
    pagination: Pagination 
}

/** Full financial and customer information returned for one meter. */
export interface MeterDetails { 
    meter: { 
        id: string; 
        serialNumber: string; 
        location: string | null; 
        installedAt: string; 
        status: 'ACTIVE' | 'INACTIVE' 
    }; 

    customer: { 
        id: string; 
        firstName: string; 
        lastName: string; 
        phoneNumber: string | null 
    }; 
    
    currentCumulativeReading: string | number | null; 
    lastReadingTimestamp: string | null; 
    totalTopups: string | number; 
    totalConsumption: string | number; 
    currentBalance: string | number; 
    monitoringStatus: MonitoringStatus 
}

/** A daily consumption data point. */
export interface ConsumptionPoint { 
    date: string; 
    consumedLitres: string | number 
}

/** Query parameters the meters endpoint supports. */
export interface MeterQueryParams { 
    search?: string;
    status?: MonitoringStatus; 
    page: number; 
    limit: number 
}
