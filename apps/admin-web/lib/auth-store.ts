'use client';

import { create } from 'zustand';
import { api, type PlatformAdmin } from './api';

interface AuthState {
  admin: PlatformAdmin | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  restore: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  admin: null,
  isAuthenticated: false,
  isLoading: false,

  login: async (email, password) => {
    set({ isLoading: true });
    try {
      const data = await api.post<{ admin: PlatformAdmin }>(
        '/api/auth/login',
        { email, password },
      );
      set({ admin: data.admin, isAuthenticated: true, isLoading: false });
      return true;
    } catch {
      set({ isLoading: false });
      return false;
    }
  },

  logout: async () => {
    try {
      await api.post('/api/auth/logout');
    } catch {
      // proceed even if backend call fails — cookie still gets cleared server-side
    }
    set({ admin: null, isAuthenticated: false });
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  },

  restore: async () => {
    try {
      const data = await api.get<{ admin: PlatformAdmin }>('/api/auth/me', {
        signal: AbortSignal.timeout(8_000),
      });
      set({ admin: data.admin, isAuthenticated: true });
    } catch {
      set({ admin: null, isAuthenticated: false });
    }
  },
}));
