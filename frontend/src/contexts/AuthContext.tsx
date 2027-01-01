import React, { createContext, useContext, useEffect, useState } from 'react';
import { authService, UserProfile, UserSettings } from '../services/authService';

interface AuthContextType {
  isAuthenticated: boolean;
  loading: boolean;
  profile: UserProfile | null;
  settings: UserSettings | null;
  activeExaminationId: string;
  setActiveExaminationId: (id: string) => void;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(Boolean(sessionStorage.getItem('preptrack_access')));
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [activeExaminationId, setActiveExaminationIdState] = useState<string>('');

  const refreshProfile = async () => {
    const token = sessionStorage.getItem('preptrack_access');
    if (!token) {
      setIsAuthenticated(false);
      setLoading(false);
      return;
    }
    try {
      const [prof, sett] = await Promise.all([authService.getProfile(), authService.getSettings()]);
      setProfile(prof);
      setSettings(sett);
      if (prof.active_examination && !activeExaminationId) {
        setActiveExaminationIdState(prof.active_examination);
      }
      setIsAuthenticated(true);
    } catch {
      setIsAuthenticated(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshProfile();
  }, []);

  const login = async (username: string, password: string) => {
    const data = await authService.login(username, password);
    if (data.user?.profile) setProfile(data.user.profile);
    if (data.user?.settings) setSettings(data.user.settings);
    if (data.user?.profile?.active_examination) {
      setActiveExaminationIdState(data.user.profile.active_examination);
    }
    setIsAuthenticated(true);
  };

  const logout = async () => {
    await authService.logout();
    setIsAuthenticated(false);
    setProfile(null);
    setSettings(null);
  };

  const setActiveExaminationId = (id: string) => {
    setActiveExaminationIdState(id);
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        loading,
        profile,
        settings,
        activeExaminationId,
        setActiveExaminationId,
        login,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
