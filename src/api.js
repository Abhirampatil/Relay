export async function request(path, method = "GET", body) {
  let res;
  try {
    res = await fetch("/api/" + path, {
      method,
      headers: { "Content-Type": "application/json", "X-Relay": "1" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Connection lost. Check your network and refresh.");
  }
  if (res.status === 204) return;
  const data = await res.json().catch(() => null);
  if (!res.ok || !data)
    throw Object.assign(
      new Error(data?.error || "Unexpected response. Refresh to retry."),
      { status: res.status },
    );
  return data;
}
