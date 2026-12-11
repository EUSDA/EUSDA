import { useEffect } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { getStoredToken } from "@/services/authService";

export function ProtectedRoute() {
  const { isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const hasValidStoredToken = Boolean(getStoredToken());
  const authorized = isAuthenticated && hasValidStoredToken;

  useEffect(() => {
    const verifySessionOnRestore = () => {
      if (!getStoredToken()) {
        logout();
        navigate("/login", { replace: true });
      }
    };

    window.addEventListener("pageshow", verifySessionOnRestore);
    window.addEventListener("popstate", verifySessionOnRestore);

    return () => {
      window.removeEventListener("pageshow", verifySessionOnRestore);
      window.removeEventListener("popstate", verifySessionOnRestore);
    };
  }, [logout, navigate]);

  if (!authorized) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { isAuthenticated } = useAuth();
  const hasValidStoredToken = Boolean(getStoredToken());

  if (isAuthenticated && hasValidStoredToken) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
