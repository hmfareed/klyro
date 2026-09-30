'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import type { SessionUser, RegisterInput, LoginInput } from '@klyro/types';

interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  isLoading: boolean;
  login: (data: LoginInput) => Promise<{ success: boolean; redirectUrl?: string; error?: string; requiresTwoFactor?: boolean; email?: string }>;
  register: (data: RegisterInput) => Promise<{ success: boolean; redirectUrl?: string; error?: string }>;
  loginWithGoogle: (data?: any) => Promise<{ success: boolean; redirectUrl?: string; error?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({
  children,
  initialUser = null,
}: {
  children: React.ReactNode;
  initialUser?: SessionUser | null;
}) {
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  const [loading, setLoading] = useState(!initialUser);

  const refreshUser = async () => {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!initialUser) {
      refreshUser();
    }
  }, []);

  const login = async (data: LoginInput) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      let json: any = null;
      try {
        json = await res.json();
      } catch {
        // Non-JSON response (e.g., server HTML error page)
      }
      if (!res.ok) {
        return {
          success: false,
          error: json?.error || (res.status === 500 ? 'Server error. Please try again later.' : `Login failed (${res.status})`),
        };
      }
      if (json?.requiresTwoFactor) {
        return { success: false, requiresTwoFactor: true, email: json.email };
      }
      setUser(json?.user);
      return { success: true, redirectUrl: json?.redirectUrl || '/workspace' };
    } catch (err: any) {
      return { success: false, error: err.message || 'An unexpected error occurred' };
    }
  };

  const register = async (data: RegisterInput) => {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      let json: any = null;
      try {
        json = await res.json();
      } catch {
        // Non-JSON response (e.g., server HTML error page)
      }
      if (!res.ok) {
        return {
          success: false,
          error: json?.error || (res.status === 500 ? 'Server error. Please try again later.' : `Registration failed (${res.status})`),
        };
      }
      setUser(json?.user);
      return { success: true, redirectUrl: json?.redirectUrl || '/onboarding' };
    } catch (err: any) {
      return { success: false, error: err.message || 'An unexpected error occurred' };
    }
  };

  const loginWithGoogle = async (extra?: any) => {
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(extra || {}),
      });
      let json: any = null;
      try {
        json = await res.json();
      } catch {
        // Non-JSON response
      }
      if (!res.ok) {
        return {
          success: false,
          error: json?.error || (res.status === 500 ? 'Server error. Please try again later.' : `Google login failed (${res.status})`),
        };
      }
      setUser(json?.user);
      return { success: true, redirectUrl: json?.redirectUrl || '/workspace' };
    } catch (err: any) {
      return { success: false, error: err.message || 'Google login failed' };
    }
  };

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      if (typeof window !== 'undefined') {
        window.location.href = '/auth/login';
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isLoading: loading,
        login,
        register,
        loginWithGoogle,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
