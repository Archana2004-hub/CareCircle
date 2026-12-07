import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { apiRequest, getApiUrl, getToken, setToken } from '../services/api';
import {
  registerDevicePushToken,
  triggerInstantLocalNotification,
} from '../services/notifications';

export interface UserInfo {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'family' | 'caregiver' | 'admin';
}

interface AuthContextValue {
  user: UserInfo | null;
  booting: boolean;
  liveAlertBanner: string | null;
  clearAlertBanner: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: Record<string, any>) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [booting, setBooting] = useState(true);
  const [liveAlertBanner, setLiveAlertBanner] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const t = await getToken();
        if (t) {
          const res = await apiRequest<{ user: UserInfo }>('/auth/me');
          setUser(res.user);
        }
      } catch {
        await setToken(null);
      } finally {
        setBooting(false);
      }
    })();
  }, []);

  useEffect(() => {
    let socket: Socket | null = null;
    (async () => {
      const token = await getToken();
      if (!user || !token) return;

      registerDevicePushToken().catch(() => {});
      const baseUrl = await getApiUrl();
      socket = io(baseUrl, { auth: { token } });

      socket.on('sos:triggered', (alert: any) => {
        const msg = `SOS ALERT: ${alert?.message || 'Urgent assistance requested!'}`;
        setLiveAlertBanner(msg);
        triggerInstantLocalNotification('CareCircle SOS Alert', msg).catch(() => {});
      });
      socket.on('medicine:missed', (data: any) => {
        const msg = `Missed Medicine Alert: ${data?.log?.medicineName || 'Check logs'}`;
        setLiveAlertBanner(msg);
        triggerInstantLocalNotification('Unconfirmed Medicine', msg).catch(() => {});
      });
    })();

    return () => {
      socket?.disconnect();
    };
  }, [user]);

  const login = async (email: string, password: string) => {
    const res = await apiRequest<{ token: string; user: UserInfo }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    await setToken(res.token);
    setUser(res.user);
  };

  const register = async (payload: Record<string, any>) => {
    const res = await apiRequest<{ token: string; user: UserInfo }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await setToken(res.token);
    setUser(res.user);
  };

  const logout = async () => {
    await setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        booting,
        liveAlertBanner,
        clearAlertBanner: () => setLiveAlertBanner(null),
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
