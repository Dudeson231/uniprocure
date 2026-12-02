import { useAuthStore } from "@/store/authStore";

const BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000").replace(/\/$/, "");

async function fetchWithAuth(endpoint: string, options: RequestInit = {}) {
  const token = useAuthStore.getState().token;
  
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));

    if (response.status === 401 && typeof window !== "undefined") {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "/";
    return null;
    
  }
    throw new Error(errorData.message || `API Request Failed: ${response.status}`);
  }

  // Handle empty responses (like 204 No Content or empty 200 OK)
  const text = await response.text();
  return text ? JSON.parse(text) : {};
}

export const api = {
  get: (endpoint: string) => fetchWithAuth(endpoint, { method: "GET" }),
  post: (endpoint: string, body?: any) => fetchWithAuth(endpoint, { method: "POST", body: body ? JSON.stringify(body) : undefined }),
  put: (endpoint: string, body?: any) => fetchWithAuth(endpoint, { method: "PUT", body: body ? JSON.stringify(body) : undefined }),
  patch: (endpoint: string, body?: any) => fetchWithAuth(endpoint, { method: "PATCH", body: body ? JSON.stringify(body) : undefined }),
  delete: (endpoint: string) => fetchWithAuth(endpoint, { method: "DELETE" }),
};