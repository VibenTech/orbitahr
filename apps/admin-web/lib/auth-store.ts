'use client';

import { create } from 'zustand';
import Cookies from 'js-cookie';
import { api, type PlatformAdmin } from './api';

interface AuthState {
  admin: PlatformAdmin | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  restore: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  admin: null,
  isAuthenticated: false,
  isLoading: false,

  login: async (email, password) => {
    set({ isLoading: true });
    try {
      const data = await api.post<{ token: string; admin: PlatformAdmin }>(
        '/api/platform/auth/login',
        { email, password },
      );
      Cookies.set('platform_token', data.token, { expires: 1, sameSite: 'strict' });
      set({ admin: data.admin, isAuthenticated: true, isLoading: false });
      return true;
    } catch {
      set({ isLoading: false });
      return false;
    }
  },

  logout: () => {
    Cookies.remove('platform_token');
    set({ admin: null, isAuthenticated: false });
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  },

  restore: async () => {
    const token = Cookies.get('platform_token');
    if (!token) return;
    try {
      const data = await api.get<{ admin: PlatformAdmin }>('/api/platform/auth/me');
      set({ admin: data.admin, isAuthenticated: true });
    } catch {
      Cookies.remove('platform_token');
    }
  },
}));
