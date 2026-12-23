import { createContext, useContext, useEffect, useState } from "react";
import { api, restoreSession } from "../api/auth";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    restoreSession.then((data) => {
      setSession(data);
      setLoading(false);
    });
  }, []);

  const login = async (fields) => setSession(await api("/login", fields));
  const signup = async (fields) => setSession(await api("/signup", fields));
  const logout = async () => {
    await api("/logout");
    setSession(null);
  };

  return (
    <AuthContext.Provider value={{ user: session?.user, loading, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
