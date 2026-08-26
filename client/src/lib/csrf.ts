export const CSRF_COOKIE = "__Host-csrf_token";
export const CSRF_HEADER = "x-csrf-token";

export function getCsrfHeaders(): Record<string, string> {
  if (typeof document === "undefined") return {};
  const token = document.cookie.split(";").map(item => item.trim()).find(item => item.startsWith(`${CSRF_COOKIE}=`))?.slice(CSRF_COOKIE.length + 1);
  return token ? { [CSRF_HEADER]: decodeURIComponent(token) } : {};
}
