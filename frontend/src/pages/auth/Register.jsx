import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const input = "w-full rounded border border-gray-300 p-2";

export default function Register() {
  const { user, signup } = useAuth();
  const [error, setError] = useState("");

  // once logged in, leave this page
  if (user) return <Navigate to="/" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    try {
      await signup(Object.fromEntries(new FormData(e.target)));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <h1 className="text-2xl font-bold">Sign up</h1>
      {error && <p className="text-red-600">{error}</p>}
      <form onSubmit={handleSubmit} className="space-y-3">
        <input className={input} name="name" placeholder="Name" required />
        <input className={input} name="email" type="email" placeholder="Email" required />
        <input className={input} name="password" type="password" placeholder="Password" minLength={8} required />
        <button className="w-full rounded bg-indigo-600 p-2 text-white">Sign up</button>
      </form>
      <a href="/api/auth/github" className="block rounded bg-gray-900 p-2 text-center text-white">
        Continue with GitHub
      </a>
      <p className="text-sm">
        Have an account? <Link to="/login" className="underline">Log in</Link>
      </p>
    </>
  );
}
