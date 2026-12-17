import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
export default function RouteGuard({ role }) {
  const { user, loading, error, refresh } = useAuth(); const location = useLocation();
  if (loading) return <main className="container section" role="status">Opening your workspace...</main>;
  if (error) return <main className="container section"><div className="alert error" role="alert">{error}<button className="button small" onClick={refresh}>Retry</button></div></main>;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace/>;
  if (role && user.role !== role) return <Navigate to="/403" replace/>;
  return <Outlet/>;
}
