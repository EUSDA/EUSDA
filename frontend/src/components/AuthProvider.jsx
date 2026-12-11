import { useCallback, useEffect, useState } from "react";
import { AUTH_UNAUTHORIZED_EVENT } from "@/API/api";
import { AuthContext } from "@/context/AuthContext";
import {
  clearStoredSession,
  getStoredToken,
  getStoredUser,
  isTokenValid,
  saveStoredSession,
} from "@/services/authService";

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(() => getStoredUser());

  const logout = useCallback(() => {
    clearStoredSession();
    setToken(null);
    setUser(null);
  }, []);

  const login = useCallback((nextToken, userData) => {
    if (!isTokenValid(nextToken)) {
      logout();
      return false;
    }
    saveStoredSession(nextToken, userData);
    setToken(nextToken);
    setUser(userData || getStoredUser());
    return true;
  }, [logout]);

  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
    };

    const handleStorage = (event) => {
      if (event.key === "token" || event.key === "auth_user" || event.key === null) {
        const nextToken = getStoredToken();
        if (!nextToken) {
          setToken(null);
          setUser(null);
        } else {
          setToken(nextToken);
          setUser(getStoredUser());
        }
      }
    };

    const handlePageShow = () => {
      // Re-verify persisted session if page is restored from browser bfcache (Back/Forward)
      const currentToken = getStoredToken();
      if (!currentToken) {
        setToken(null);
        setUser(null);
      }
    };

    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    window.addEventListener("storage", handleStorage);
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [logout]);

  const isAuthenticated = Boolean(token && isTokenValid(token));

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated,
        isLoading: false,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
