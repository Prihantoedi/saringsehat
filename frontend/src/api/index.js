import axios from "axios";

// Same-origin in production (nginx proxies /api -> gateway).
// VITE_API_BASE can override for direct-access/dev setups.
const API_BASE = import.meta.env.VITE_API_BASE || "/api";

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise = null;

function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = api
      .post("/auth/refresh")
      .then(({ data }) => {
        localStorage.setItem("access_token", data.accessToken);
        return data.accessToken;
      })
      .catch((err) => {
        localStorage.removeItem("access_token");
        if (typeof window !== "undefined") {
          window.location.href = "/login";
        }
        throw err;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const isAuthCall = originalRequest?.url?.includes("/auth/refresh");
    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !isAuthCall
    ) {
      originalRequest._retry = true;
      try {
        const newToken = await refreshAccessToken();
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  register: (data) => api.post("/auth/register", data),
  login: (data) => api.post("/auth/login", data),
  refresh: () => api.post("/auth/refresh"),
  logout: () => api.post("/auth/logout"),
};

export const searchApi = {
  search: (query) => api.post("/search", { query }),
};

export const watchRulesApi = {
  getRules: () => api.get("/watch-rules"),
  createRule: (data) => api.post("/watch-rules", data),
};

export const alertsApi = {
  getAlerts: () => api.get("/alerts"),
  markRead: (alertId) => api.post(`/alerts/${alertId}/read`),
};

export const productsApi = {
  getProducts: () => api.get("/products"),
};

export default api;
