import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "./AuthProvider";

function Loading() {
  return (
    <main className="wrap" style={{ paddingTop: 48 }}>
      <p className="intro" role="status">Loading…</p>
    </main>
  );
}

export function RequireAuth() {
  const { loading, user } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/signin" replace />;
  return <Outlet />;
}

export function RequireAdmin() {
  const { loading, isAdmin } = useAuth();
  if (loading) return <Loading />;
  if (!isAdmin) return <Navigate to="/plan" replace />;
  return <Outlet />;
}
