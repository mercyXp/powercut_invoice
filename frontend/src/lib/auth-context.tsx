"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, clearTokens, getAccessToken, setTokens } from "@/lib/api";

export interface BusinessSummary {
  id: string;
  business_name: string;
  business_type: string;
  address: string;
  phone_number: string;
  email: string | null;
  tpin: string;
  verification_status: string;
  is_active: boolean;
}

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  phone_number: string;
  role: "BUSINESS_OWNER" | "BUSINESS_OPERATOR" | "SYSTEM_ADMIN";
  is_active: boolean;
  onboarding_completed: boolean;
  created_at: string;
  business: BusinessSummary | null;
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  refreshUser: () => Promise<UserProfile | null>;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (payload: Record<string, string>) => Promise<UserProfile>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async (): Promise<UserProfile | null> => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const me = await apiFetch<UserProfile>("/auth/me");
      setUser(me);
      setLoading(false);
      return me;
    } catch {
      clearTokens();
      setUser(null);
      setLoading(false);
      return null;
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string): Promise<UserProfile> => {
    const res = await apiFetch<{
      access_token: string;
      refresh_token: string;
      user: UserProfile;
    }>("/auth/login", {
      method: "POST",
      skipAuth: true,
      body: JSON.stringify({ email, password }),
    });
    setTokens(res.access_token, res.refresh_token);
    setUser(res.user);
    return res.user;
  };

  const register = async (payload: Record<string, string>): Promise<UserProfile> => {
    const res = await apiFetch<{
      access_token: string;
      refresh_token: string;
      user: UserProfile;
    }>("/auth/register", {
      method: "POST",
      skipAuth: true,
      body: JSON.stringify(payload),
    });
    setTokens(res.access_token, res.refresh_token);
    setUser(res.user);
    return res.user;
  };

  const logout = async (): Promise<void> => {
    try {
      if (getAccessToken()) {
        await apiFetch("/auth/logout", { method: "POST" });
      }
    } catch {
      // ignore logout error
    } finally {
      clearTokens();
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
