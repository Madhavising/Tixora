export async function api(path, body) {
  const res = await fetch("/api/auth" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  });
  if (res.status === 204) return null;
  // proxy errors (backend down) return HTML, not JSON
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Something went wrong. Please try again.");
  return data;
}

// Runs once per page load. A refresh token works only once,
// and React StrictMode would otherwise call this twice.
export const restoreSession = api("/refresh").catch(() => null);
