import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("sportshub_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const path = window.location.pathname;
      if (path !== "/login" && path !== "/register") {
        localStorage.removeItem("sportshub_token");
        localStorage.removeItem("sportshub_user");
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export const getErrorMessage = (error, fallback = "An unexpected error occurred.") => {
  const detail = error?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail.map((d) => d.msg || JSON.stringify(d)).join(", ");
  }
  return error?.message || fallback;
};

export const authAPI = {
  login: (data) => api.post("/api/auth/login", data),
  register: (data) => api.post("/api/auth/register", data),
  me: () => api.get("/api/auth/me"),
  logout: () => api.post("/api/auth/logout"),
  changePassword: (data) => api.post("/api/auth/change-password", data),
};

export const dashboardAPI = {
  stats: () => api.get("/api/dashboard/stats"),
  charts: () => api.get("/api/dashboard/charts"),
  recentActivities: (limit = 12) => api.get("/api/dashboard/recent-activities", { params: { limit } }),
};

export const sportsAPI = {
  list: (params) => api.get("/api/sports", { params }),
  categories: () => api.get("/api/sports/categories"),
  get: (id) => api.get(`/api/sports/${id}`),
  create: (data) => api.post("/api/sports", data),
  update: (id, data) => api.put(`/api/sports/${id}`, data),
  delete: (id) => api.delete(`/api/sports/${id}`),
};

export const playersAPI = {
  list: (params) => api.get("/api/players", { params }),
  get: (id) => api.get(`/api/players/${id}`),
  create: (data) => api.post("/api/players", data),
  update: (id, data) => api.put(`/api/players/${id}`, data),
  delete: (id, hardDelete = false) =>
    api.delete(`/api/players/${id}`, { params: { hard_delete: hardDelete } }),
};

export const teamsAPI = {
  list: (params) => api.get("/api/teams", { params }),
  get: (id) => api.get(`/api/teams/${id}`),
  create: (data) => api.post("/api/teams", data),
  update: (id, data) => api.put(`/api/teams/${id}`, data),
  delete: (id) => api.delete(`/api/teams/${id}`),
  addMember: (teamId, data) => api.post(`/api/teams/${teamId}/members`, data),
  removeMember: (teamId, playerId) => api.delete(`/api/teams/${teamId}/members/${playerId}`),
  assignCaptain: (teamId, playerId) => api.put(`/api/teams/${teamId}/captain`, { player_id: playerId }),
};

export const teamRequestsAPI = {
  list: (params) => api.get("/api/team-requests", { params }),
  create: (data) => api.post("/api/team-requests", data),
  approve: (id) => api.put(`/api/team-requests/${id}/approve`),
  reject: (id, data) => api.put(`/api/team-requests/${id}/reject`, data || {}),
};

export const tournamentsAPI = {
  list: (params) => api.get("/api/tournaments", { params }),
  get: (id) => api.get(`/api/tournaments/${id}`),
  create: (data) => api.post("/api/tournaments", data),
  update: (id, data) => api.put(`/api/tournaments/${id}`, data),
  delete: (id) => api.delete(`/api/tournaments/${id}`),
  registerTeam: (id, teamId) => api.post(`/api/tournaments/${id}/teams`, { team_id: teamId }),
  withdrawTeam: (id, teamId) => api.delete(`/api/tournaments/${id}/teams/${teamId}`),
  leaderboard: (id) => api.get(`/api/tournaments/${id}/leaderboard`),
};

export const matchesAPI = {
  list: (params) => api.get("/api/matches", { params }),
  get: (id) => api.get(`/api/matches/${id}`),
  create: (data) => api.post("/api/matches", data),
  update: (id, data) => api.put(`/api/matches/${id}`, data),
  delete: (id) => api.delete(`/api/matches/${id}`),
  recordResult: (id, data) => api.post(`/api/matches/${id}/result`, data),
};

export const leaderboardAPI = {
  list: (params) => api.get("/api/leaderboard", { params }),
};

export const settingsAPI = {
  get: () => api.get("/api/settings"),
  update: (data) => api.put("/api/settings", data),
};

export default api;
