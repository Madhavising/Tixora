import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const input = "w-full rounded border border-gray-300 p-2";

export default function Login() {
  const { user, login } = useAuth();
  const [searchParams] = useSearchParams();
  // the GitHub callback sends failures back here as ?error=...
  const [error, setError] = useState(searchParams.get("error") || "");

  // once logged in, leave this page
  if (user) return <Navigate to="/" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    try {
      await login(Object.fromEntries(new FormData(e.target)));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <h1 className="text-2xl font-bold">Log in</h1>
      {error && <p className="text-red-600">{error}</p>}
      <form onSubmit={handleSubmit} className="space-y-3">
        <input className={input} name="email" type="email" placeholder="Email" required />
        <input className={input} name="password" type="password" placeholder="Password" required />
        <button className="w-full rounded bg-indigo-600 p-2 text-white">Log in</button>
      </form>
      <a href="/api/auth/github" className="block rounded bg-gray-900 p-2 text-center text-white">
        Continue with GitHub
      </a>
      <p className="text-sm">
        No account? <Link to="/signup" className="underline">Sign up</Link>
      </p>
    </>
  );
}
