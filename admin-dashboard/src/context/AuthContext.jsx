import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../services/api.js';
import { connectSocket, disconnectSocket } from '../services/socket.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(() => {
    const stored = localStorage.getItem('proctor_admin');
    return stored ? JSON.parse(stored) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('proctor_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function verify() {
      if (token) {
        try {
          const { admin: me } = await authApi.me();
          setAdmin(me);
          localStorage.setItem('proctor_admin', JSON.stringify(me));
          connectSocket(token);
        } catch {
          handleLogout();
        }
      }
      setLoading(false);
    }
    verify();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function login(email, password) {
    const { token: t, admin: a } = await authApi.login(email, password);
    localStorage.setItem('proctor_token', t);
    localStorage.setItem('proctor_admin', JSON.stringify(a));
    setToken(t);
    setAdmin(a);
    connectSocket(t);
    return a;
  }

  async function handleLogout() {
    try {
      if (token) await authApi.logout();
    } catch {
      /* ignore */
    }
    localStorage.removeItem('proctor_token');
    localStorage.removeItem('proctor_admin');
    setToken(null);
    setAdmin(null);
    disconnectSocket();
  }

  const value = useMemo(
    () => ({ admin, token, loading, login, logout: handleLogout, isAuthenticated: !!token }),
    [admin, token, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
