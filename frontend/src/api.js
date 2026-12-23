export async function api(path, body) {
  const res = await fetch("/api/auth" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  });
  const data = res.status === 204 ? null : await res.json();
  if (!res.ok) throw new Error(data.message);
  return data;
}

// Runs once per page load. A refresh token works only once,
// and React StrictMode would otherwise call this twice.
export const restoreSession = api("/refresh").catch(() => null);
