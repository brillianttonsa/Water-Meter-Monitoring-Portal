import { Route, Routes } from 'react-router-dom'
import { AppLayout } from '../components/layout/AppLayout'
import { AlertsPage } from '../pages/AlertsPage'
import { DashboardPage } from '../pages/DashboardPage'
import { MeterDetailsPage } from '../pages/MeterDetailsPage'
import { MetersPage } from '../pages/MetersPage'
import { LoginPage } from '../pages/LoginPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { RequireStaff } from './RequireStaff'

/** Declares public login and staff-protected portal routes. */
export function AppRoutes() {
    return <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireStaff />}>
            <Route element={<AppLayout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/meters" element={<MetersPage />} />
                <Route path="/meters/:id" element={<MeterDetailsPage />} />
                <Route path="/alerts" element={<AlertsPage />} />
                <Route path="*" element={<NotFoundPage />} />
            </Route>
        </Route>
    </Routes>
}
