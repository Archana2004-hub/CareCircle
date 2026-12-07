import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = '@carecircle_token';
const API_URL_KEY = '@carecircle_api_url';
export const DEFAULT_API_URL =
  process.env.EXPO_PUBLIC_API_URL || 'https://carecircle-23ni.onrender.com';

let cachedToken: string | null = null;
let cachedUrl: string | null = null;

export async function getApiUrl(): Promise<string> {
  if (cachedUrl) return cachedUrl;
  const stored = await AsyncStorage.getItem(API_URL_KEY);
  const resolved = stored || DEFAULT_API_URL;
  cachedUrl = resolved;
  return resolved;
}

export async function setApiUrl(url: string): Promise<string> {
  const cleaned = url.trim().replace(/\/+$/, '');
  cachedUrl = cleaned;
  await AsyncStorage.setItem(API_URL_KEY, cleaned);
  return cleaned;
}

export async function getToken(): Promise<string | null> {
  if (cachedToken) return cachedToken;
  cachedToken = await AsyncStorage.getItem(TOKEN_KEY);
  return cachedToken;
}

export async function setToken(token: string | null): Promise<void> {
  cachedToken = token;
  if (token) {
    await AsyncStorage.setItem(TOKEN_KEY, token);
  } else {
    await AsyncStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const baseUrl = await getApiUrl();
  const token = await getToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);

  try {
    const res = await fetch(`${baseUrl}/api${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data as T;
  } catch (err: any) {
    if (err.name === 'AbortError') {
      throw new Error('Request timed out. Please check your internet or backend connection.');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}
