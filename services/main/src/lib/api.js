// Resolve backend base URL: localhost -> /api, else https://api.<root>/api
export function resolveApiBase() {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost") || /^\d+\.\d+\.\d+\.\d+$/.test(host)) {
        return "/api";
    }
    const parts = host.split(".");
    const root = parts.length > 2 ? parts.slice(-2).join(".") : host;
    return `${window.location.protocol}//api.${root}/api`;
}

export const API = resolveApiBase();

export async function apiRequest(path, options = {}) {
    const response = await fetch(`${API}${path}`, {
        headers: { "Content-Type": "application/json", ...(options.headers || {}) },
        ...options,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Request failed");
    return data;
}
