import { Route, Routes } from 'react-router-dom'
import { AppLayout } from '../components/layout/AppLayout'
import { AlertsPage } from '../pages/AlertsPage'
import { DashboardPage } from '../pages/DashboardPage'
import { MeterDetailsPage } from '../pages/MeterDetailsPage'
import { MetersPage } from '../pages/MetersPage'
import { NotFoundPage } from '../pages/NotFoundPage'

/** Declares the portal's public client-side routes inside the shared application layout. */
export function AppRoutes() { 
    return <Routes>
        <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/meters" element={<MetersPage />} />
            <Route path="/meters/:id" element={<MeterDetailsPage />} />
            <Route path="/alerts" element={<AlertsPage />} />
            <Route path="*" element={<NotFoundPage />} />
        </Route>
    </Routes> }
