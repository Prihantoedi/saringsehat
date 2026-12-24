import { useState, useEffect } from "react";
import { authApi } from "../api/index";

export function useAuth() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (token) {
      setUser({ token });
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    const { data } = await authApi.login({ email, password });
    localStorage.setItem("access_token", data.accessToken);
    setUser({ token: data.accessToken, userId: data.userId });
    return data;
  };

  const register = async (email, password) => {
    const { data } = await authApi.register({ email, password });
    localStorage.setItem("access_token", data.accessToken);
    setUser({ token: data.accessToken, userId: data.userId });
    return data;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore logout errors (e.g. already expired token)
    }
    localStorage.removeItem("access_token");
    setUser(null);
    window.location.href = "/login";
  };

  return { user, loading, login, register, logout, isAuthenticated: !!user };
}
