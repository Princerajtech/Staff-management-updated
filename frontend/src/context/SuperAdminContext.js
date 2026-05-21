import { createContext, useContext, useEffect, useState } from "react";
import saApi from "@/lib/saApi";

const Ctx = createContext(null);

export function SuperAdminProvider({ children }) {
  const [sa, setSa] = useState(null);
  const [ready, setReady] = useState(false);

  const fetchMe = async () => {
    try {
      const { data } = await saApi.get("/super-admin/me");
      setSa(data);
    } catch {
      setSa(null);
    } finally {
      setReady(true);
    }
  };

  useEffect(() => { fetchMe(); }, []);

  const login = async (email, password) => {
    const { data } = await saApi.post("/super-admin/login", { email, password });
    if (data.access_token) localStorage.setItem("sa_token", data.access_token);
    setSa(data);
    return data;
  };

  const logout = async () => {
    try { await saApi.post("/super-admin/logout"); } catch {}
    localStorage.removeItem("sa_token");
    setSa(null);
  };

  return (
    <Ctx.Provider value={{ sa, ready, login, logout, refresh: fetchMe }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSuperAdmin() {
  return useContext(Ctx);
}
