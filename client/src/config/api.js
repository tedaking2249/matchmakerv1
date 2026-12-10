const BASE_URL = (
  import.meta.env.VITE_API_URL || "https://matchmakerv1-backend.vercel.app"
).replace(/\/+$/, "");

export function apiUrl(path) {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${BASE_URL}${cleanPath}`;
}
