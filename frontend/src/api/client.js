const API_BASE = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

export function getAuthToken() {
  return localStorage.getItem("token") || "";
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem("token", token);
  } else {
    localStorage.removeItem("token");
  }
}

export async function apiRequest(endpoint, method = "GET", body = null) {
  const headers = {
    "Content-Type": "application/json",
  };
  const token = getAuthToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const config = {
    method,
    headers,
  };
  if (body) {
    config.body = JSON.stringify(body);
  }

  try {
    const res = await fetch(`${API_BASE}${endpoint}`, config);
    let data;
    try {
      data = await res.json();
    } catch (e) {
      data = {};
    }

    if (!res.ok) {
      throw new Error(data.message || data.detail || `Request failed with status ${res.status}`);
    }
    return data.data !== undefined ? data.data : data;
  } catch (err) {
    if (err.name === "TypeError" && err.message === "Failed to fetch") {
      throw new Error("Unable to connect to FastAPI backend server at " + API_BASE + ". Please ensure the server is running.");
    }
    throw err;
  }
}

// ── Auth API ──
export const authApi = {
  login: (email, password) => apiRequest("/api/auth/login", "POST", { email, password }),
  register: (name, email, password, role) => apiRequest("/api/auth/register", "POST", { name, email, password, role }),
  getMe: () => apiRequest("/api/auth/me"),
};

// ── Student Auth API ──
export const studentAuthApi = {
  login: (email, password) => apiRequest("/api/student/auth/login", "POST", { email, password }),
  register: (name, email, password, college, course) =>
    apiRequest("/api/student/auth/register", "POST", { name, email, password, college, course }),
  getMe: () => apiRequest("/api/student/auth/me"),
};

// ── Opportunities API ──
export const opportunitiesApi = {
  list: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return apiRequest(`/api/opportunities${q ? `?${q}` : ""}`);
  },
  getById: (id) => apiRequest(`/api/opportunities/${id}`),
  create: (opp) => apiRequest("/api/opportunities", "POST", opp),
  update: (id, opp) => apiRequest(`/api/opportunities/${id}`, "PUT", opp),
  delete: (id) => apiRequest(`/api/opportunities/${id}`, "DELETE"),
};

// ── Applications API ──
export const applicationsApi = {
  list: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return apiRequest(`/api/applications${q ? `?${q}` : ""}`);
  },
  apply: (opportunity_id, cover_note) => apiRequest("/api/applications", "POST", { opportunity_id, cover_note }),
  updateStatus: (id, status, feedback, interview_time) =>
    apiRequest(`/api/applications/${id}/status`, "PATCH", { status, feedback, interview_time }),
  withdraw: (id) => apiRequest(`/api/applications/${id}/withdraw`, "POST"),
};

// ── Internships API ──
export const internshipsApi = {
  list: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return apiRequest(`/api/internships${q ? `?${q}` : ""}`);
  },
  create: (data) => apiRequest("/api/internships", "POST", data),
  updateProgress: (id, progress_percentage, status) => apiRequest(`/api/internships/${id}`, "PATCH", { progress_percentage, status }),
};

// ── Submissions API ──
export const submissionsApi = {
  list: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return apiRequest(`/api/submissions${q ? `?${q}` : ""}`);
  },
  submit: (data) => apiRequest("/api/submissions", "POST", data),
  review: (id, status, mentor_feedback) => apiRequest(`/api/submissions/${id}/review`, "POST", { status, mentor_feedback }),
};

// ── Student Platform API ──
export const studentPlatformApi = {
  getDashboard: () => apiRequest("/api/student/dashboard"),
  getProfile: () => apiRequest("/api/student/profile"),
  updateProfile: (profile) => apiRequest("/api/student/profile", "PUT", profile),
  getApplications: () => apiRequest("/api/student/applications"),
  getInternships: () => apiRequest("/api/student/internships"),
  getProjects: () => apiRequest("/api/student/projects"),
  getTasks: () => apiRequest("/api/student/tasks"),
  getCertificates: () => apiRequest("/api/student/certificates"),
  getNotifications: () => apiRequest("/api/student/notifications"),
  getProductivity: () => apiRequest("/api/student/productivity"),
};

// ── Certificates API ──
export const certificatesApi = {
  list: () => apiRequest("/api/certificates"),
  issue: (data) => apiRequest("/api/certificates", "POST", data),
};

// ── Notifications API ──
export const notificationsApi = {
  list: () => apiRequest("/api/notifications"),
  markRead: (id) => apiRequest(`/api/notifications/${id}/read`, "PATCH"),
};

// ── Projects API ──
export const projectsApi = {
  list: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return apiRequest(`/api/projects?${q}`);
  },
  getById: (id) => apiRequest(`/api/projects/${id}`),
  create: (project) => apiRequest("/api/projects", "POST", project),
  update: (id, project) => apiRequest(`/api/projects/${id}`, "PUT", project),
  patchStatus: (id, status) => apiRequest(`/api/projects/${id}/status`, "PATCH", { status }),
  delete: (id) => apiRequest(`/api/projects/${id}`, "DELETE"),
  getTasks: (id) => apiRequest(`/api/projects/${id}/tasks`),
};

// ── Tasks API ──
export const tasksApi = {
  list: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return apiRequest(`/api/tasks?${q}`);
  },
  getById: (id) => apiRequest(`/api/tasks/${id}`),
  create: (task) => apiRequest("/api/tasks", "POST", task),
  update: (id, task) => apiRequest(`/api/tasks/${id}`, "PUT", task),
  patchStatus: (id, status) => apiRequest(`/api/tasks/${id}/status`, "PATCH", { status }),
  patchAssign: (id, assignee_id) => apiRequest(`/api/tasks/${id}/assign`, "PATCH", { assignee_id }),
  delete: (id) => apiRequest(`/api/tasks/${id}`, "DELETE"),
  getOverdue: () => apiRequest("/api/tasks/overdue"),
  getUpcoming: () => apiRequest("/api/tasks/upcoming"),
};

// ── Users API ──
export const usersApi = {
  list: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return apiRequest(`/api/users?${q}`);
  },
  getById: (id) => apiRequest(`/api/users/${id}`),
  create: (user) => apiRequest("/api/users", "POST", user),
  update: (id, user) => apiRequest(`/api/users/${id}`, "PUT", user),
  delete: (id) => apiRequest(`/api/users/${id}`, "DELETE"),
};

// ── Analytics API ──
export const analyticsApi = {
  getOverview: (days = 30) => apiRequest(`/api/analytics/overview?days=${days}`),
  getRecruitment: () => apiRequest("/api/analytics/recruitment"),
};

// ── AI API ──
export const aiApi = {
  generateProject: (prompt) => apiRequest("/api/ai/generate-project", "POST", { prompt }),
  breakdownTask: (task_title, project_context = "") => apiRequest("/api/ai/breakdown-task", "POST", { task_title, project_context }),
  generateTaskDescription: (title, context = "") => apiRequest("/api/ai/task-description", "POST", { title, context }),
  recommendPriority: (data) => apiRequest("/api/ai/recommend-priority", "POST", data),
  getProjectSummary: (project_id) => apiRequest("/api/ai/project-summary", "POST", { project_id }),
  getProductivityInsights: (timeframe = "this_week") => apiRequest("/api/ai/productivity-insights", "POST", { timeframe }),
  recommendOpportunities: () => apiRequest("/api/ai/recommend-opportunities", "POST"),
  resumeAdvice: (resume_text) => apiRequest("/api/ai/resume-advice", "POST", { resume_text }),
};

// ── Admin HR Management API ──
export const adminHrApi = {
  list: () => apiRequest("/api/admin/hr"),
  create: (data) => apiRequest("/api/admin/hr", "POST", data),
  update: (id, data) => apiRequest(`/api/admin/hr/${id}`, "PATCH", data),
  impersonate: (id) => apiRequest(`/api/admin/hr/${id}/impersonate`, "POST"),
  getActivity: (id) => apiRequest(`/api/admin/hr/${id}/activity`),
};

