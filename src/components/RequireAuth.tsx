import { Navigate, Outlet, useLocation } from 'react-router';
import { useMe } from '../api/useMe';
import { rememberReturn } from '../lib/invite';

export function RequireAuth() {
  const me = useMe();
  const { pathname } = useLocation();
  if (me.data === null) {
    rememberReturn(pathname);
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}
