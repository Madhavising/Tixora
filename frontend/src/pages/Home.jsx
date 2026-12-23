import { useAuth } from "../context/AuthContext";

export default function Home() {
  const { user, logout } = useAuth();
  return (
    <>
      <p>Hello, {user.name} ({user.role})</p>
      <button className="rounded border px-4 py-2" onClick={logout}>Log out</button>
    </>
  );
}
