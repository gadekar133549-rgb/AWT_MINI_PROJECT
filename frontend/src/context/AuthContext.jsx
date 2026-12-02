import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('routewise_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('routewise_token')));

  useEffect(() => {
    const token = localStorage.getItem('routewise_token');
    if (!token) {
      setLoading(false);
      return;
    }

    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data.user);
        localStorage.setItem('routewise_user', JSON.stringify(res.data.user));
      })
      .catch(() => {
        localStorage.removeItem('routewise_token');
        localStorage.removeItem('routewise_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const persistSession = (token, userData) => {
    localStorage.setItem('routewise_token', token);
    localStorage.setItem('routewise_user', JSON.stringify(userData));
    setUser(userData);
  };

  const register = async (payload) => {
    const res = await api.post('/auth/register', payload);
    persistSession(res.data.token, res.data.user);
    return res.data.user;
  };

  const login = async (payload) => {
    const res = await api.post('/auth/login', payload);
    persistSession(res.data.token, res.data.user);
    return res.data.user;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local session regardless of network outcome.
    }
    localStorage.removeItem('routewise_token');
    localStorage.removeItem('routewise_user');
    setUser(null);
  };

  const updateProfile = async (payload) => {
    const res = await api.put('/auth/profile', payload);
    setUser(res.data.user);
    localStorage.setItem('routewise_user', JSON.stringify(res.data.user));
    return res.data.user;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        register,
        login,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
