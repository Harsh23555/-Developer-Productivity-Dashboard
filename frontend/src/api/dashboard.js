import { apiRequest } from "./client";

export const api = {
  summary:           (p = {}) => {
    const q = new URLSearchParams(p).toString();
    return apiRequest(`/api/dashboard/summary${q ? `?${q}` : ""}`);
  },
  productivity:      (p = {}) => {
    const q = new URLSearchParams(p).toString();
    return apiRequest(`/api/dashboard/productivity${q ? `?${q}` : ""}`);
  },
  tasksByStatus:     () => apiRequest("/api/dashboard/tasks-by-status"),
  tasksByPriority:   () => apiRequest("/api/dashboard/tasks-by-priority"),
  projectProgress:   () => apiRequest("/api/dashboard/project-progress"),
  userProductivity:  () => apiRequest("/api/dashboard/user-productivity"),
  recentActivity:    (p = {}) => {
    const q = new URLSearchParams(p).toString();
    return apiRequest(`/api/dashboard/recent-activity${q ? `?${q}` : ""}`);
  },
  upcomingDeadlines: (p = {}) => {
    const q = new URLSearchParams(p).toString();
    return apiRequest(`/api/dashboard/upcoming-deadlines${q ? `?${q}` : ""}`);
  },
};
