export const rp = (n) => "Rp" + Number(n).toLocaleString("id-ID");
let csrf;
export async function api(path, body, options, method = body ? "POST" : "GET") {
  if (body && path !== "menu" && path !== "status" && !csrf)
    await api("session");
  const multipart = body instanceof FormData;
  const res = await fetch("/api/" + path, {
    signal: options?.signal,
    cache: "no-store",
    method,
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      ...(!multipart ? { "Content-Type": "application/json" } : {}),
      ...(csrf ? { "X-CSRF-TOKEN": csrf } : {}),
    },
    body: multipart ? body : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 419) csrf = undefined;
  if (!res.ok)
    throw Error(
      res.status === 419
        ? "Sesi berubah. Coba lagi."
        : data.message || "Server belum tersedia. Coba lagi.",
    );
  if (data.csrf) csrf = data.csrf;
  return data;
}
