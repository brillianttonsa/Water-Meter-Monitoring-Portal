import { useQuery } from '@tanstack/react-query'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { getCurrentStaff, STAFF_QUERY_KEY } from '../api/auth.api'
import { LoadingState } from '../components/common/States'

export function RequireStaff() {
  const location = useLocation()
  const staff = useQuery({
    queryKey: STAFF_QUERY_KEY,
    queryFn: getCurrentStaff,
    retry: false,
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  })

  if (staff.isPending) {
    return <LoadingState label="Checking staff session…" />
  }
  if (staff.isError) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }
  return <Outlet />
}
