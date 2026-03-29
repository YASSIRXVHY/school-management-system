import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api, getToken, setToken } from "../api/client";

export type Role = "ADMIN" | "TEACHER" | "STUDENT";

export type AuthUser = {
  id: string;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
};

type AuthState = {
  user: AuthUser | null;
  token: string | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
};

const AuthContextObj = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }): React.ReactElement {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setTok] = useState<string | null>(() => getToken());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const t = getToken();
    setTok(t);
    if (!t) {
      setReady(true);
      return;
    }
    void (async () => {
      try {
        const me = await api<AuthUser>("/api/auth/me");
        setUser(me);
      } catch {
        setToken(null);
        setTok(null);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api<{ token: string; user: AuthUser }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setToken(res.token);
    setTok(res.token);
    setUser(res.user);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setTok(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user: user ?? null,
      token,
      ready,
      login,
      logout,
    }),
    [user, token, ready, login, logout]
  );

  return <AuthContextObj.Provider value={value}>{children}</AuthContextObj.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContextObj);
  if (!ctx) {
    throw new Error("useAuth outside AuthProvider");
  }
  return ctx;
}

export function useRequireAuth(): AuthState & { user: AuthUser; token: string } {
  const a = useAuth();
  if (!a.user || !a.token) {
    throw new Error("Unauthorized");
  }
  return a as AuthState & { user: AuthUser; token: string };
}
