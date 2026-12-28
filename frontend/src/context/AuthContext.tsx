import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, getStoredToken, setStoredToken } from '@/lib/api';
import type { User } from '@/types';
import { useTheme } from './ThemeContext';

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const queryClient = useQueryClient();
  const { setTheme } = useTheme();

  const applyUserTheme = useCallback(
    (u: User | null) => {
      if (u?.settings?.theme) {
        setTheme(u.settings.theme === 'LIGHT' ? 'light' : 'dark');
      }
    },
    [setTheme]
  );

  const refreshUser = useCallback(async () => {
    try {
      const data = await api.get<{ user: User }>('/auth/me');
      setUser(data.user);
      applyUserTheme(data.user);
    } catch {
      setUser(null);
      setStoredToken(null);
    } finally {
      setIsLoading(false);
    }
  }, [applyUserTheme]);

  useEffect(() => {
    const hasToken = Boolean(getStoredToken());
    if (hasToken) {
      void refreshUser();
    } else {
      setUser(null);
      setIsLoading(false);
    }
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const data = await api.post<{ user: User; token: string }>('/auth/login', { email, password });
    setStoredToken(data.token);
    setUser(data.user);
    applyUserTheme(data.user);
    queryClient.clear();
    return data.user;
  };

  const register = async (name: string, email: string, password: string) => {
    const data = await api.post<{ user: User; token: string }>('/auth/register', {
      name,
      email,
      password,
    });
    setStoredToken(data.token);
    setUser(data.user);
    applyUserTheme(data.user);
    queryClient.clear();
    return data.user;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network errors on logout
    }
    setStoredToken(null);
    setUser(null);
    queryClient.clear();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshUser,
        setUser,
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
