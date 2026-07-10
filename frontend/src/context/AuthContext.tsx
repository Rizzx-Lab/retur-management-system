import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';

// Gunakan axios langsung, bukan dari services (biar lebih simpel)
// Karena kita sudah set default headers di sini

interface User {
  id: number;
  name: string;
  email: string;
  role: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<string>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Base URL dari environment
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Cek session saat pertama kali load
  useEffect(() => {
    const checkAuth = async () => {
      // FIX: pakai sessionStorage, bukan localStorage -- supaya token
      // otomatis hilang begitu tab/window browser ditutup, dan user WAJIB
      // login ulang tiap buka browser baru (sesuai keputusan terbaru),
      // bukan "tetap login" seperti sebelumnya.
      const token = sessionStorage.getItem('token');
      if (token) {
        axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        try {
          const response = await axios.get(`${API_BASE_URL}/auth/me`);
          setUser(response.data.user);
        } catch {
          sessionStorage.removeItem('token');
          delete axios.defaults.headers.common['Authorization'];
        }
      }
      setLoading(false);
    };
    checkAuth();
  }, []);

  const login = async (email: string, password: string) => {
    const response = await axios.post(`${API_BASE_URL}/auth/login`, {
      email: email.trim(),
      password,
    });
    const { token, user, redirect_to } = response.data;
    sessionStorage.setItem('token', token);
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    setUser(user);
    return redirect_to;
  };

  const logout = async () => {
    await axios.post(`${API_BASE_URL}/auth/logout`);
    sessionStorage.removeItem('token');
    delete axios.defaults.headers.common['Authorization'];
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      login,
      logout,
      isAuthenticated: !!user,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};