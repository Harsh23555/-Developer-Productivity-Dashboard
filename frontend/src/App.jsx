import { useState, useEffect } from "react";
import { useDashboard } from "./hooks/useDashboard";
import {
  authApi, projectsApi, tasksApi, usersApi, analyticsApi, aiApi, adminHrApi, opportunitiesApi,
  getAuthToken, setAuthToken
} from "./api/client";
import StudentPortal from "./components/StudentPortal";
import HRPortal from "./components/HRPortal";



// ── Tiny Utilities ─────────────────────────────────────────────────────────────
function pct(n) { return `${(n || 0).toFixed(1)}%`; }
function fmt(n) { return (n ?? 0).toLocaleString(); }

function ScoreBar({ value, max = 100, color = "#6366f1" }) {
  const w = Math.max(0, Math.min(100, ((value || 0) / max) * 100));
  return (
    <div style={{ background: "#1e1e2e", borderRadius: 4, height: 6, flex: 1, overflow: "hidden" }}>
      <div style={{ width: `${w}%`, height: "100%", background: color, borderRadius: 4, transition: "width .4s" }} />
    </div>
  );
}

function Spinner() {
  return (
    <div style={{ display: "flex", justifyContent: "center", padding: 32 }}>
      <div style={{
        width: 28, height: 28, border: "3px solid #334155",
        borderTop: "3px solid #6366f1", borderRadius: "50%",
        animation: "spin 0.7s linear infinite"
      }} />
    </div>
  );
}

function ErrorMsg({ msg }) {
  return (
    <div style={{ padding: "12px 16px", background: "#3f1212", color: "#f87171", borderRadius: 8, fontSize: 13, marginBottom: 16 }}>
      ⚠ {msg}
    </div>
  );
}

function SuccessMsg({ msg }) {
  return (
    <div style={{ padding: "12px 16px", background: "#064e3b", color: "#34d399", borderRadius: 8, fontSize: 13, marginBottom: 16 }}>
      ✓ {msg}
    </div>
  );
}

function Card({ title, children, style = {}, headerAction = null }) {
  return (
    <div style={{
      background: "#1e1e2e", border: "1px solid #2d2d3d",
      borderRadius: 12, padding: "20px 24px", ...style
    }}>
      {title && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h3 style={{ margin: 0, fontSize: 13, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: "#818cf8" }}>{title}</h3>
          {headerAction}
        </div>
      )}
      {children}
    </div>
  );
}

// ── Status & Priority Badges ──────────────────────────────────────────────────
const STATUS_COLOR = {
  todo: "#f59e0b",
  in_progress: "#6366f1",
  completed: "#22c55e",
  blocked: "#ef4444",
};

const PRIORITY_COLOR = {
  critical: "#dc2626",
  high: "#ef4444",
  medium: "#f59e0b",
  low: "#22c55e",
};

function StatusBadge({ status }) {
  const color = STATUS_COLOR[status] || "#94a3b8";
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 6,
      padding: "3px 10px", borderRadius: 12, fontSize: 11, fontWeight: 600,
      background: `${color}22`, color: color, border: `1px solid ${color}44`
    }}>
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: color }} />
      {(status || "todo").replace("_", " ").toUpperCase()}
    </span>
  );
}

function PriorityBadge({ priority }) {
  const color = PRIORITY_COLOR[priority] || "#f59e0b";
  return (
    <span style={{
      padding: "2px 8px", borderRadius: 4, fontSize: 10, fontWeight: 700,
      background: `${color}22`, color: color, textTransform: "uppercase"
    }}>
      {priority}
    </span>
  );
}

// ── KPI Block ──────────────────────────────────────────────────────────────────
function KpiBlock({ label, value, sub, accent = "#6366f1" }) {
  return (
    <div style={{ textAlign: "center", flex: 1, padding: "12px 8px", minWidth: 120 }}>
      <div style={{ fontSize: 32, fontWeight: 700, color: accent, lineHeight: 1.1 }}>{fmt(value)}</div>
      <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 4 }}>{label}</div>
      {sub && <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

function Pill({ label, count, color }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0" }}>
      <div style={{ width: 10, height: 10, borderRadius: "50%", background: color, flexShrink: 0 }} />
      <span style={{ flex: 1, fontSize: 13, color: "#cbd5e1" }}>{label}</span>
      <span style={{ fontWeight: 700, fontSize: 14, color: "#e2e8f0" }}>{fmt(count)}</span>
    </div>
  );
}

// ── Trend Chart Component ────────────────────────────────────────────────────
function TrendChart({ data }) {
  if (!data || data.length === 0) return <div style={{ color: "#475569", fontSize: 12, padding: 16 }}>No daily trend data available for selected range.</div>;
  const maxCreated = Math.max(...data.map(d => d.tasks_created), 1);
  const last14 = data.slice(-14);

  return (
    <div>
      <div style={{ display: "flex", gap: 4, alignItems: "flex-end", height: 90 }}>
        {last14.map((d, i) => (
          <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", gap: 2, alignItems: "center" }}>
            <div style={{
              width: "100%", height: `${(d.tasks_completed / maxCreated) * 75}px`,
              background: "#22c55e", borderRadius: "2px 2px 0 0", minHeight: 2,
            }} title={`${d.tasks_completed} completed on ${d.date}`} />
            <div style={{
              width: "100%", height: `${((d.tasks_created - d.tasks_completed) / maxCreated) * 75}px`,
              background: "#6366f144", borderRadius: "0 0 2px 2px", minHeight: 1,
            }} title={`${d.tasks_created} created on ${d.date}`} />
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 16, marginTop: 10, fontSize: 11, color: "#64748b" }}>
        <span><span style={{ color: "#22c55e" }}>■</span> Completed</span>
        <span><span style={{ color: "#6366f188" }}>■</span> Created</span>
      </div>
    </div>
  );
}

// ── Admin HR Management View ──────────────────────────────────────────────────
function AdminHRView({ onOpenHRPortal }) {
  const [hrAccounts, setHrAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({ name: "", email: "", password: "Password123!", organization: "DevPulse Tech" });

  const [editHr, setEditHr] = useState(null);
  const [editForm, setEditForm] = useState({ name: "", email: "", organization: "", is_active: true, new_password: "" });

  useEffect(() => {
    loadHR();
  }, []);

  const loadHR = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminHrApi.list();
      setHrAccounts(res.data?.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await adminHrApi.create(createForm);
      alert("HR Account created successfully!");
      setShowCreateModal(false);
      setCreateForm({ name: "", email: "", password: "Password123!", organization: "DevPulse Tech" });
      loadHR();
    } catch (err) {
      alert("Failed to create HR account: " + err.message);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editHr) return;
    try {
      await adminHrApi.update(editHr.id, editForm);
      alert("HR Account updated successfully!");
      setEditHr(null);
      loadHR();
    } catch (err) {
      alert("Failed to update HR account: " + err.message);
    }
  };

  const handleToggleStatus = async (hr) => {
    try {
      await adminHrApi.update(hr.id, { is_active: !hr.is_active });
      loadHR();
    } catch (err) {
      alert("Status toggle failed: " + err.message);
    }
  };

  if (loading) return <Spinner />;
  if (error) return <ErrorMsg msg={error} />;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, color: "#f8fafc" }}>Admin Panel — HR & Recruiter Management</h2>
          <p style={{ margin: "4px 0 0 0", fontSize: 13, color: "#94a3b8" }}>
            Manage HR user accounts, grant recruitment access, monitor candidate pipelines, and securely open HR portals.
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          style={{
            background: "#10b981", color: "#fff", border: "none", borderRadius: 8,
            padding: "10px 18px", fontWeight: 700, fontSize: 13, cursor: "pointer"
          }}
        >
          + Add New HR Account
        </button>
      </div>

      {/* HR Overview Summary Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16 }}>
        <div style={{ background: "#181825", border: "1px solid #2d2d3d", borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: 12, color: "#94a3b8" }}>Total HR Accounts</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: "#a855f7", marginTop: 4 }}>{hrAccounts.length}</div>
        </div>
        <div style={{ background: "#181825", border: "1px solid #2d2d3d", borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: 12, color: "#94a3b8" }}>Active HR Accounts</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: "#10b981", marginTop: 4 }}>{hrAccounts.filter(h => h.is_active).length}</div>
        </div>
        <div style={{ background: "#181825", border: "1px solid #2d2d3d", borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: 12, color: "#94a3b8" }}>Total Opportunities</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: "#6366f1", marginTop: 4 }}>
            {hrAccounts.reduce((acc, h) => acc + (h.metrics?.opportunities_created || 0), 0)}
          </div>
        </div>
        <div style={{ background: "#181825", border: "1px solid #2d2d3d", borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: 12, color: "#94a3b8" }}>Applications Received</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: "#3b82f6", marginTop: 4 }}>
            {hrAccounts.reduce((acc, h) => acc + (h.metrics?.applications_received || 0), 0)}
          </div>
        </div>
        <div style={{ background: "#181825", border: "1px solid #2d2d3d", borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: 12, color: "#94a3b8" }}>Students Hired</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: "#ec4899", marginTop: 4 }}>
            {hrAccounts.reduce((acc, h) => acc + (h.metrics?.students_hired || 0), 0)}
          </div>
        </div>
      </div>

      {/* HR Accounts Table */}
      <div style={{ background: "#181825", border: "1px solid #2d2d3d", borderRadius: 12, padding: 20, overflowX: "auto" }}>
        <h3 style={{ margin: "0 0 16px 0", fontSize: 16 }}>HR Accounts & Recruitment Performance Metrics</h3>
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: "1px solid #2d2d3d", color: "#94a3b8" }}>
              <th style={{ padding: "12px 10px" }}>HR Manager</th>
              <th style={{ padding: "12px 10px" }}>Organization</th>
              <th style={{ padding: "12px 10px" }}>Status</th>
              <th style={{ padding: "12px 10px" }}>Opportunities</th>
              <th style={{ padding: "12px 10px" }}>Applications</th>
              <th style={{ padding: "12px 10px" }}>Shortlisted</th>
              <th style={{ padding: "12px 10px" }}>Interviews</th>
              <th style={{ padding: "12px 10px" }}>Hired</th>
              <th style={{ padding: "12px 10px" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {hrAccounts.map(hr => (
              <tr key={hr.id} style={{ borderBottom: "1px solid #1c1c2b" }}>
                <td style={{ padding: "14px 10px" }}>
                  <div style={{ fontWeight: 700, color: "#f8fafc" }}>{hr.name}</div>
                  <div style={{ fontSize: 11, color: "#64748b" }}>{hr.email}</div>
                </td>
                <td style={{ padding: "14px 10px", color: "#cbd5e1" }}>{hr.organization}</td>
                <td style={{ padding: "14px 10px" }}>
                  <button
                    onClick={() => handleToggleStatus(hr)}
                    style={{
                      background: hr.is_active ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)",
                      color: hr.is_active ? "#10b981" : "#ef4444",
                      border: `1px solid ${hr.is_active ? "#10b98133" : "#ef444433"}`,
                      borderRadius: 20, padding: "4px 12px", fontSize: 11, fontWeight: 700, cursor: "pointer"
                    }}
                  >
                    {hr.is_active ? "● ACTIVE" : "○ INACTIVE"}
                  </button>
                </td>
                <td style={{ padding: "14px 10px", fontWeight: 700, color: "#a78bfa" }}>{hr.metrics?.opportunities_created || 0}</td>
                <td style={{ padding: "14px 10px", fontWeight: 700, color: "#3b82f6" }}>{hr.metrics?.applications_received || 0}</td>
                <td style={{ padding: "14px 10px", fontWeight: 700, color: "#f59e0b" }}>{hr.metrics?.candidates_shortlisted || 0}</td>
                <td style={{ padding: "14px 10px", fontWeight: 700, color: "#a855f7" }}>{hr.metrics?.interviews_scheduled || 0}</td>
                <td style={{ padding: "14px 10px", fontWeight: 700, color: "#10b981" }}>{hr.metrics?.students_hired || 0}</td>
                <td style={{ padding: "14px 10px" }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <button
                      onClick={() => onOpenHRPortal(hr)}
                      style={{
                        background: "#6366f1", color: "#fff", border: "none", borderRadius: 6,
                        padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer",
                        display: "flex", alignItems: "center", gap: 4
                      }}
                      title="Impersonate & Open HR Portal Interface"
                    >
                      🚀 Open HR Portal
                    </button>
                    <button
                      onClick={() => {
                        setEditHr(hr);
                        setEditForm({ name: hr.name, email: hr.email, organization: hr.organization, is_active: hr.is_active, new_password: "" });
                      }}
                      style={{
                        background: "#2d2d3d", color: "#cbd5e1", border: "none", borderRadius: 6,
                        padding: "6px 10px", fontSize: 12, cursor: "pointer"
                      }}
                    >
                      ✏️ Edit
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* CREATE HR MODAL */}
      {showCreateModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#181826", border: "1px solid #2d2d3d", borderRadius: 12, padding: 24, width: 450, maxWidth: "90%" }}>
            <h3 style={{ margin: "0 0 14px 0" }}>Create New HR / Recruiter Account</h3>
            <form onSubmit={handleCreate} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>Full Name</label>
                <input type="text" placeholder="e.g. Ananya Sharma" required value={createForm.name} onChange={e => setCreateForm({ ...createForm, name: e.target.value })} style={{ width: "100%", padding: 10, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>Email Address</label>
                <input type="email" placeholder="hr.ananya@company.com" required value={createForm.email} onChange={e => setCreateForm({ ...createForm, email: e.target.value })} style={{ width: "100%", padding: 10, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>Initial Password</label>
                <input type="password" required value={createForm.password} onChange={e => setCreateForm({ ...createForm, password: e.target.value })} style={{ width: "100%", padding: 10, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>Organization / Company</label>
                <input type="text" required value={createForm.organization} onChange={e => setCreateForm({ ...createForm, organization: e.target.value })} style={{ width: "100%", padding: 10, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 10 }}>
                <button type="button" onClick={() => setShowCreateModal(false)} style={{ background: "#ef4444", color: "#fff", border: "none", borderRadius: 6, padding: "8px 14px", cursor: "pointer" }}>Cancel</button>
                <button type="submit" style={{ background: "#10b981", color: "#fff", border: "none", borderRadius: 6, padding: "8px 16px", fontWeight: 700, cursor: "pointer" }}>Create Account</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT HR MODAL */}
      {editHr && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#181826", border: "1px solid #2d2d3d", borderRadius: 12, padding: 24, width: 450, maxWidth: "90%" }}>
            <h3 style={{ margin: "0 0 14px 0" }}>Edit HR Account #{editHr.id}</h3>
            <form onSubmit={handleUpdate} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>Full Name</label>
                <input type="text" required value={editForm.name} onChange={e => setEditForm({ ...editForm, name: e.target.value })} style={{ width: "100%", padding: 10, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>Email Address</label>
                <input type="email" required value={editForm.email} onChange={e => setEditForm({ ...editForm, email: e.target.value })} style={{ width: "100%", padding: 10, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>Organization</label>
                <input type="text" required value={editForm.organization} onChange={e => setEditForm({ ...editForm, organization: e.target.value })} style={{ width: "100%", padding: 10, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>Reset Password (Optional)</label>
                <input type="password" placeholder="Leave blank to keep unchanged" value={editForm.new_password} onChange={e => setEditForm({ ...editForm, new_password: e.target.value })} style={{ width: "100%", padding: 10, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 10 }}>
                <button type="button" onClick={() => setEditHr(null)} style={{ background: "#ef4444", color: "#fff", border: "none", borderRadius: 6, padding: "8px 14px", cursor: "pointer" }}>Cancel</button>
                <button type="submit" style={{ background: "#6366f1", color: "#fff", border: "none", borderRadius: 6, padding: "8px 16px", fontWeight: 700, cursor: "pointer" }}>Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

// ── Navigation Bar ───────────────────────────────────────────────────────────
function Navbar({ activeTab, setActiveTab, user, onLogout, onQuickLogin, onOpenAuth }) {

  const tabs = [
    { id: "dashboard", label: "📊 Dashboard" },
    { id: "projects", label: "📁 Projects" },
    { id: "tasks", label: "📋 Task Board" },
    { id: "hr_management", label: "👔 HR Management" },
    { id: "analytics", label: "📈 Analytics" },
    { id: "ai", label: "🤖 AI Workspace" },
    { id: "team", label: "👥 Team" },
  ];

  return (

    <div style={{
      display: "flex", justifyContent: "space-between", alignItems: "center",
      borderBottom: "1px solid #2d2d3d", paddingBottom: 16, marginBottom: 24, flexWrap: "wrap", gap: 12
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{
          width: 36, height: 36, borderRadius: 8, background: "linear-gradient(135deg, #6366f1, #a78bfa)",
          display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, color: "#fff"
        }}>
          ⚡
        </div>
        <div>
          <div style={{ fontSize: 16, fontWeight: 700, color: "#f1f5f9" }}>DevPulse AI</div>
          <div style={{ fontSize: 11, color: "#64748b" }}>Developer Productivity Platform</div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 6, background: "#181825", padding: 4, borderRadius: 8, border: "1px solid #2d2d3d" }}>
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            style={{
              background: activeTab === t.id ? "#6366f1" : "transparent",
              color: activeTab === t.id ? "#ffffff" : "#94a3b8",
              border: "none", padding: "8px 14px", borderRadius: 6, fontSize: 13, fontWeight: 600,
              cursor: "pointer", transition: "all .2s"
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        {user ? (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#f1f5f9" }}>{user.name}</div>
              <span style={{ fontSize: 10, color: "#a78bfa", textTransform: "uppercase", fontWeight: 700 }}>{user.role}</span>
            </div>
            <button
              onClick={onLogout}
              style={{
                background: "#2d2d3d", color: "#cbd5e1", border: "none", padding: "6px 12px",
                borderRadius: 6, fontSize: 12, cursor: "pointer"
              }}
            >
              Logout
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button
              onClick={() => onQuickLogin("sneha.gupta@example.com")}
              style={{
                background: "#10b981", color: "#ffffff", border: "none", padding: "8px 14px",
                borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 4
              }}
            >
              🎓 Open Student Portal
            </button>
            <button
              onClick={() => onQuickLogin("hr@example.com")}
              style={{
                background: "#a855f7", color: "#ffffff", border: "none", padding: "8px 14px",
                borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: "pointer"
              }}
            >
              👔 HR Portal
            </button>
            <button
              onClick={onOpenAuth}
              style={{
                background: "#6366f1", color: "#ffffff", border: "none", padding: "8px 16px",
                borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer"
              }}
            >
              Login / Register
            </button>
          </div>
        )}
      </div>
    </div>
  );
}


// ── Auth Modal ───────────────────────────────────────────────────────────────
function AuthModal({ onClose, onAuthSuccess }) {
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("developer");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      let res;
      if (isLogin) {
        res = await authApi.login(email, password);
      } else {
        res = await authApi.register(name, email, password, role);
      }
      setAuthToken(res.access_token);
      onAuthSuccess(res.user);
      onClose();
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex",
      alignItems: "center", justifyContent: "center", zIndex: 100, backdropFilter: "blur(4px)"
    }}>
      <div style={{ background: "#1e1e2e", border: "1px solid #2d2d3d", borderRadius: 12, padding: 28, width: 380, maxWidth: "90%" }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 20 }}>
          <h3 style={{ margin: 0, fontSize: 18, color: "#f1f5f9" }}>{isLogin ? "Login to Account" : "Register New Account"}</h3>
          <button onClick={onClose} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", fontSize: 18 }}>✕</button>
        </div>

        {err && <ErrorMsg msg={err} />}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {!isLogin && (
            <div>
              <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>Full Name</label>
              <input required value={name} onChange={e => setName(e.target.value)} placeholder="Rahul Sharma" style={inputStyle} />
            </div>
          )}
          <div>
            <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>Email Address</label>
            <input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="rahul@example.com" style={inputStyle} />
          </div>
          <div>
            <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>Password</label>
            <input required type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" style={inputStyle} />
          </div>
          {!isLogin && (
            <div>
              <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>Role</label>
              <select value={role} onChange={e => setRole(e.target.value)} style={inputStyle}>
                <option value="student">Student</option>
                <option value="hr">HR / Recruiter</option>
                <option value="mentor">Mentor</option>
                <option value="developer">Developer</option>
                <option value="manager">Manager</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          )}
          <button disabled={loading} type="submit" style={{
            background: "#6366f1", color: "#fff", border: "none", padding: 12, borderRadius: 6,
            fontSize: 14, fontWeight: 600, cursor: "pointer", marginTop: 8
          }}>
            {loading ? "Processing..." : (isLogin ? "Login" : "Register")}
          </button>
        </form>

        <div style={{ textAlign: "center", marginTop: 16, fontSize: 12, color: "#64748b" }}>
          {isLogin ? "Don't have an account? " : "Already registered? "}
          <button onClick={() => setIsLogin(!isLogin)} style={{ background: "none", border: "none", color: "#818cf8", cursor: "pointer", fontWeight: 600 }}>
            {isLogin ? "Register" : "Login"}
          </button>
        </div>
      </div>
    </div>
  );
}


const inputStyle = {
  width: "100%", background: "#0f0f1a", border: "1px solid #2d2d3d", color: "#e2e8f0",
  padding: "9px 12px", borderRadius: 6, fontSize: 13, boxSizing: "border-box"
};

// ── Views ────────────────────────────────────────────────────────────────────

// 1. Dashboard View
function DashboardView({ filters, setFilters }) {
  const { summary, productivity, tasksByStatus, tasksByPriority, projectProgress, userProductivity, recentActivity, deadlines } = useDashboard(filters);

  const S = summary.data;
  const P = productivity.data;
  const TS = tasksByStatus.data;
  const TP = tasksByPriority.data;
  const PP = projectProgress.data;
  const UP = userProductivity.data;
  const RA = recentActivity.data;
  const DD = deadlines.data;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* KPI Cards */}
      <Card>
        {summary.loading && <Spinner />}
        {summary.error && <ErrorMsg msg={summary.error} />}
        {S && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between" }}>
            <KpiBlock label="Total Users" value={S.total_users} sub={`${S.active_users} active`} accent="#6366f1" />
            <KpiBlock label="Projects" value={S.total_projects} sub={`${S.active_projects} active`} accent="#8b5cf6" />
            <KpiBlock label="Total Tasks" value={S.total_tasks} accent="#06b6d4" />
            <KpiBlock label="Completed" value={S.completed_tasks} sub={pct(S.completion_rate)} accent="#22c55e" />
            <KpiBlock label="In Progress" value={S.in_progress_tasks} accent="#f59e0b" />
            <KpiBlock label="Overdue" value={S.overdue_tasks} accent="#ef4444" />
            <KpiBlock label="Productivity Score" value={S.productivity_score} sub="/ 100" accent="#a78bfa" />
          </div>
        )}
      </Card>

      {/* Row 2: Trend Chart + Status & Priority Distribution */}
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 20 }}>
        <Card title="Productivity Velocity (Last 14 Days)">
          {productivity.loading ? <Spinner /> : <TrendChart data={P?.daily} />}
        </Card>
        <Card title="Tasks by Status">
          {tasksByStatus.loading ? <Spinner /> : (
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <Pill label="Todo" count={TS?.todo} color={STATUS_COLOR.todo} />
              <Pill label="In Progress" count={TS?.in_progress} color={STATUS_COLOR.in_progress} />
              <Pill label="Completed" count={TS?.completed} color={STATUS_COLOR.completed} />
              <Pill label="Blocked" count={TS?.blocked} color={STATUS_COLOR.blocked} />
            </div>
          )}
        </Card>
        <Card title="Tasks by Priority">
          {tasksByPriority.loading ? <Spinner /> : (
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <Pill label="Critical" count={TP?.critical} color={PRIORITY_COLOR.critical} />
              <Pill label="High" count={TP?.high} color={PRIORITY_COLOR.high} />
              <Pill label="Medium" count={TP?.medium} color={PRIORITY_COLOR.medium} />
              <Pill label="Low" count={TP?.low} color={PRIORITY_COLOR.low} />
            </div>
          )}
        </Card>
      </div>

      {/* Row 3: Leaderboard + Project Progress */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        <Card title="Developer Productivity Leaderboard">
          {userProductivity.loading ? <Spinner /> : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12, maxHeight: 260, overflowY: "auto" }}>
              {UP?.map(u => (
                <div key={u.user_id} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{ width: 28, fontSize: 13, fontWeight: 700, color: "#64748b" }}>#{u.rank}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                      <span style={{ fontWeight: 600, color: "#f1f5f9" }}>{u.user_name}</span>
                      <span style={{ fontWeight: 700, color: "#a78bfa" }}>{u.productivity_score} pts</span>
                    </div>
                    <ScoreBar value={u.productivity_score} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Active Project Progress">
          {projectProgress.loading ? <Spinner /> : (
            <div style={{ display: "flex", flexDirection: "column", gap: 14, maxHeight: 260, overflowY: "auto" }}>
              {PP?.map(p => (
                <div key={p.project_id}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                    <span style={{ fontWeight: 600, color: "#f1f5f9" }}>{p.project_name}</span>
                    <span style={{ fontSize: 12, color: "#94a3b8" }}>{p.completed_tasks}/{p.total_tasks} ({pct(p.progress_percentage)})</span>
                  </div>
                  <ScoreBar value={p.progress_percentage} color="#22c55e" />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

// 2. Projects View
function ProjectsView() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [aiSummary, setAiSummary] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const res = await projectsApi.list();
      setProjects(res.items || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProjects(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await projectsApi.create({ name, description });
      setName(""); setDescription(""); setShowModal(false);
      fetchProjects();
    } catch (e) { alert(e.message); }
  };

  const handleAISummary = async (id) => {
    setAiLoading(true);
    try {
      const res = await aiApi.getProjectSummary(id);
      setAiSummary(res);
    } catch (e) { alert(e.message); }
    finally { setAiLoading(false); }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, color: "#f1f5f9" }}>Projects</h2>
          <div style={{ fontSize: 12, color: "#64748b" }}>Manage active team projects and track progress</div>
        </div>
        <button onClick={() => setShowModal(true)} style={{
          background: "#6366f1", color: "#fff", border: "none", padding: "9px 16px",
          borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer"
        }}>
          + New Project
        </button>
      </div>

      {showModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100 }}>
          <div style={{ background: "#1e1e2e", border: "1px solid #2d2d3d", borderRadius: 12, padding: 24, width: 400 }}>
            <h3 style={{ margin: "0 0 16px", color: "#f1f5f9" }}>Create New Project</h3>
            <form onSubmit={handleCreate} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <input required placeholder="Project Name" value={name} onChange={e => setName(e.target.value)} style={inputStyle} />
              <textarea placeholder="Description" value={description} onChange={e => setDescription(e.target.value)} style={{ ...inputStyle, minHeight: 80 }} />
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 8 }}>
                <button type="button" onClick={() => setShowModal(false)} style={{ background: "#2d2d3d", color: "#cbd5e1", border: "none", padding: "8px 14px", borderRadius: 6, cursor: "pointer" }}>Cancel</button>
                <button type="submit" style={{ background: "#6366f1", color: "#fff", border: "none", padding: "8px 14px", borderRadius: 6, cursor: "pointer", fontWeight: 600 }}>Create</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {aiSummary && (
        <Card title={`🤖 AI Summary for ${aiSummary.project_name}`} headerAction={<button onClick={() => setAiSummary(null)} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer" }}>✕</button>}>
          <div style={{ display: "flex", gap: 12, marginBottom: 12 }}>
            <span style={{ padding: "4px 10px", borderRadius: 12, fontSize: 12, fontWeight: 700, background: aiSummary.project_health === "GOOD" ? "#064e3b" : "#7f1d1d", color: aiSummary.project_health === "GOOD" ? "#34d399" : "#f87171" }}>
              Health: {aiSummary.project_health}
            </span>
            <span style={{ fontSize: 13, color: "#cbd5e1" }}>Progress: {pct(aiSummary.progress_percentage)}</span>
          </div>
          <div style={{ fontSize: 13, color: "#94a3b8", marginBottom: 8 }}>Key Risks:</div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "#f87171" }}>
            {aiSummary.key_risks.map((r, i) => <li key={i}>{r}</li>)}
          </ul>
        </Card>
      )}

      {loading ? <Spinner /> : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 16 }}>
          {projects.map(p => (
            <Card key={p.id} style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                  <h4 style={{ margin: 0, fontSize: 16, color: "#f1f5f9" }}>{p.name}</h4>
                  <StatusBadge status={p.status} />
                </div>
                <p style={{ fontSize: 12, color: "#94a3b8", margin: "0 0 16px", minHeight: 36 }}>{p.description || "No description provided."}</p>
              </div>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#cbd5e1", marginBottom: 4 }}>
                  <span>Tasks ({p.completed_task_count}/{p.task_count})</span>
                  <span>{pct(p.progress_percentage)}</span>
                </div>
                <ScoreBar value={p.progress_percentage} color="#22c55e" />
                <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid #2d2d3d", display: "flex", justifyContent: "space-between" }}>
                  <button onClick={() => handleAISummary(p.id)} style={{ background: "#2d2d3d", color: "#a78bfa", border: "none", padding: "6px 12px", borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
                    🤖 AI Health Check
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// 3. Tasks Kanban Board View
function TasksView() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchTasks = async () => {
    setLoading(true);
    try {
      const res = await tasksApi.list({ limit: 100 });
      setTasks(res.items || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchTasks(); }, []);

  const moveStatus = async (taskId, newStatus) => {
    try {
      await tasksApi.patchStatus(taskId, newStatus);
      fetchTasks();
    } catch (e) { alert(e.message); }
  };

  const columns = [
    { id: "todo", label: "📌 TODO" },
    { id: "in_progress", label: "⚡ IN PROGRESS" },
    { id: "completed", label: "✓ COMPLETED" },
    { id: "blocked", label: "⛔ BLOCKED" },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, color: "#f1f5f9" }}>Task Kanban Board</h2>
          <div style={{ fontSize: 12, color: "#64748b" }}>Organize and move tasks through execution stages</div>
        </div>
      </div>

      {loading ? <Spinner /> : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, overflowX: "auto" }}>
          {columns.map(col => {
            const colTasks = tasks.filter(t => t.status === col.id);
            return (
              <div key={col.id} style={{ background: "#181825", border: "1px solid #2d2d3d", borderRadius: 10, padding: 14, minHeight: 450 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, paddingBottom: 8, borderBottom: "1px solid #2d2d3d" }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: STATUS_COLOR[col.id] }}>{col.label}</span>
                  <span style={{ fontSize: 11, background: "#2d2d3d", color: "#cbd5e1", padding: "2px 8px", borderRadius: 10 }}>{colTasks.length}</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {colTasks.map(t => (
                    <div key={t.id} style={{ background: "#1e1e2e", border: "1px solid #2d2d3d", borderRadius: 8, padding: 12 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                        <PriorityBadge priority={t.priority} />
                        {t.is_overdue && <span style={{ fontSize: 10, color: "#ef4444", fontWeight: 700 }}>OVERDUE</span>}
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: "#f1f5f9", marginBottom: 4 }}>{t.title}</div>
                      <div style={{ fontSize: 11, color: "#94a3b8", marginBottom: 10 }}>{t.description || "No details."}</div>

                      <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 8, paddingTop: 8, borderTop: "1px solid #2d2d3d" }}>
                        {columns.filter(c => c.id !== col.id).map(c => (
                          <button key={c.id} onClick={() => moveStatus(t.id, c.id)} style={{
                            background: "#0f0f1a", border: "1px solid #2d2d3d", color: "#94a3b8",
                            padding: "3px 6px", borderRadius: 4, fontSize: 9, cursor: "pointer"
                          }}>
                            → {c.label.split(" ")[1]}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// 4. Analytics View
function AnalyticsView() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    analyticsApi.getOverview(30).then(res => {
      setData(res);
      setLoading(false);
    });
  }, []);

  if (loading) return <Spinner />;

  const S = data?.summary;
  const W = data?.workload_distribution || [];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <h2 style={{ margin: 0, fontSize: 20, color: "#f1f5f9" }}>Analytics & Productivity Insights</h2>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
        <Card title="Completion Rate">
          <div style={{ fontSize: 32, fontWeight: 700, color: "#22c55e" }}>{pct(S?.completion_rate)}</div>
        </Card>
        <Card title="Avg Productivity Score">
          <div style={{ fontSize: 32, fontWeight: 700, color: "#a78bfa" }}>{S?.average_productivity_score} pts</div>
        </Card>
        <Card title="Blocked Tasks">
          <div style={{ fontSize: 32, fontWeight: 700, color: "#ef4444" }}>{S?.blocked_tasks}</div>
        </Card>
        <Card title="Total Tasks">
          <div style={{ fontSize: 32, fontWeight: 700, color: "#06b6d4" }}>{S?.total_tasks}</div>
        </Card>
      </div>

      <Card title="Developer Workload & Productivity Distribution">
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {W.map(w => (
            <div key={w.user_id} style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ width: 140, fontSize: 13, fontWeight: 600, color: "#f1f5f9" }}>{w.user_name}</div>
              <div style={{ width: 80, fontSize: 11, color: "#94a3b8" }}>{w.role}</div>
              <div style={{ flex: 1 }}>
                <ScoreBar value={w.score} />
              </div>
              <div style={{ width: 120, fontSize: 12, textAlign: "right", color: "#cbd5e1" }}>
                {w.completed_tasks}/{w.assigned_tasks} tasks ({w.score} pts)
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

// 5. AI Workspace View
function AIWorkspaceView() {
  const [prompt, setPrompt] = useState("Build an E-Commerce Platform with Payment Gateway");
  const [projectResult, setProjectResult] = useState(null);
  const [breakdownTask, setBreakdownTask] = useState("Implement Authentication API");
  const [breakdownResult, setBreakdownResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  const handleGenerateProject = async () => {
    setLoading(true); setMsg("");
    try {
      const res = await aiApi.generateProject(prompt);
      setProjectResult(res);
    } catch (e) { alert(e.message); }
    finally { setLoading(false); }
  };

  const handleSaveProject = async () => {
    if (!projectResult) return;
    try {
      const proj = await projectsApi.create({
        name: projectResult.project_name,
        description: projectResult.project_description
      });
      for (const t of projectResult.recommended_tasks) {
        await tasksApi.create({
          title: t.title,
          description: t.description,
          project_id: proj.id,
          priority: t.priority === "high" ? "high" : "medium"
        });
      }
      setMsg("✅ Generated project & tasks saved to Database!");
    } catch (e) { alert(e.message); }
  };

  const handleBreakdown = async () => {
    setLoading(true); setMsg("");
    try {
      const res = await aiApi.breakdownTask(breakdownTask);
      setBreakdownResult(res);
    } catch (e) { alert(e.message); }
    finally { setLoading(false); }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <h2 style={{ margin: 0, fontSize: 20, color: "#f1f5f9" }}>🤖 AI Project & Task Management Workspace</h2>
        <div style={{ fontSize: 12, color: "#64748b" }}>Leverage AI to structure projects, breakdown tasks, and recommend priorities</div>
      </div>

      {msg && <SuccessMsg msg={msg} />}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        {/* Project Generator */}
        <Card title="AI Project Generator">
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <textarea value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="Describe project requirement..." style={{ ...inputStyle, minHeight: 70 }} />
            <button onClick={handleGenerateProject} disabled={loading} style={{
              background: "linear-gradient(135deg, #6366f1, #a78bfa)", color: "#fff", border: "none",
              padding: 10, borderRadius: 6, fontWeight: 600, cursor: "pointer"
            }}>
              {loading ? "Generating..." : "⚡ Generate Project Plan"}
            </button>
          </div>

          {projectResult && (
            <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid #2d2d3d" }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#f1f5f9", marginBottom: 4 }}>{projectResult.project_name}</div>
              <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 12 }}>{projectResult.project_description}</div>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#818cf8", marginBottom: 6 }}>Generated Tasks ({projectResult.recommended_tasks.length}):</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 180, overflowY: "auto", marginBottom: 12 }}>
                {projectResult.recommended_tasks.map((t, i) => (
                  <div key={i} style={{ background: "#0f0f1a", padding: 8, borderRadius: 6, fontSize: 12, color: "#cbd5e1" }}>
                    • <strong>{t.title}</strong> — {t.estimated_effort}
                  </div>
                ))}
              </div>
              <button onClick={handleSaveProject} style={{
                background: "#22c55e", color: "#fff", border: "none", padding: "8px 14px",
                borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: "pointer"
              }}>
                💾 Save Project to DB
              </button>
            </div>
          )}
        </Card>

        {/* Task Breakdown */}
        <Card title="AI Task Breakdown Engine">
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <input value={breakdownTask} onChange={e => setBreakdownTask(e.target.value)} placeholder="Parent Task Title..." style={inputStyle} />
            <button onClick={handleBreakdown} disabled={loading} style={{
              background: "linear-gradient(135deg, #06b6d4, #3b82f6)", color: "#fff", border: "none",
              padding: 10, borderRadius: 6, fontWeight: 600, cursor: "pointer"
            }}>
              {loading ? "Breaking down..." : "🧩 Generate Subtasks"}
            </button>
          </div>

          {breakdownResult && (
            <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid #2d2d3d" }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#f1f5f9", marginBottom: 8 }}>Subtasks for "{breakdownResult.parent_task}":</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 220, overflowY: "auto" }}>
                {breakdownResult.subtasks.map((st, i) => (
                  <div key={i} style={{ background: "#0f0f1a", padding: 10, borderRadius: 6 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: "#f1f5f9" }}>{st.title}</div>
                    <div style={{ fontSize: 11, color: "#94a3b8" }}>{st.description}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

// 6. Team View
function TeamView() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    usersApi.list({ limit: 50 }).then(res => {
      setUsers(res.items || []);
      setLoading(false);
    });
  }, []);

  if (loading) return <Spinner />;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <h2 style={{ margin: 0, fontSize: 20, color: "#f1f5f9" }}>Team Management</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 16 }}>
        {users.map(u => (
          <Card key={u.id} style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{
              width: 42, height: 42, borderRadius: "50%", background: "#6366f133", color: "#818cf8",
              display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 16
            }}>
              {u.name.charAt(0)}
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: "#f1f5f9" }}>{u.name}</div>
              <div style={{ fontSize: 12, color: "#64748b" }}>{u.email}</div>
              <span style={{ fontSize: 10, color: "#a78bfa", textTransform: "uppercase", fontWeight: 700, marginTop: 4, display: "inline-block" }}>{u.role}</span>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ── Staff Portal Selector Component ──────────────────────────────────────────
function StaffPortalSelector({ onNavigateToAdmin }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  const portals = [
    { id: "admin", name: "Admin Portal", role: "ADMIN", desc: "System management, users, analytics", icon: "⚡" },
    { id: "hr", name: "HR Recruiter Portal", role: "HR", desc: "Recruitment, opportunities, hiring", icon: "👔" }
  ];

  const filteredPortals = portals.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.role.toLowerCase().includes(searchTerm.toLowerCase()) ||
    searchTerm.toLowerCase().includes("admin") ||
    searchTerm.toLowerCase().includes("hr")
  );

  const handleSelect = () => {
    onNavigateToAdmin();
    setSearchTerm("");
    setIsOpen(false);
  };

  return (
    <div style={{ position: "relative", minWidth: 280 }}>
      <div style={{ display: "flex", alignItems: "center", background: "#0f0f1a", border: "1px solid #3b82f6aa", borderRadius: 8, padding: "4px 8px" }}>
        <span style={{ fontSize: 13, marginRight: 6 }}>🔍</span>
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => { setSearchTerm(e.target.value); setIsOpen(true); }}
          onFocus={() => setIsOpen(true)}
          placeholder="Staff Access: Search Admin / HR..."
          style={{
            background: "transparent", border: "none", color: "#f8fafc",
            fontSize: 12, outline: "none", width: "100%"
          }}
        />
        <div style={{ display: "flex", gap: 4 }}>
          <button
            onClick={handleSelect}
            style={{ background: "#6366f122", border: "1px solid #6366f144", color: "#818cf8", borderRadius: 4, padding: "2px 6px", fontSize: 10, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}
            title="Navigate to /admin for Staff Login"
          >
            Admin
          </button>
          <button
            onClick={handleSelect}
            style={{ background: "#a855f722", border: "1px solid #a855f744", color: "#c084fc", borderRadius: 4, padding: "2px 6px", fontSize: 10, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}
            title="Navigate to /admin for Staff Login"
          >
            HR
          </button>
        </div>
      </div>

      {isOpen && searchTerm.trim() !== "" && (
        <div style={{
          position: "absolute", top: "100%", left: 0, right: 0, marginTop: 4,
          background: "#181826", border: "1px solid #3b82f6", borderRadius: 8,
          boxShadow: "0 10px 25px rgba(0,0,0,0.5)", zIndex: 100, overflow: "hidden"
        }}>
          <div style={{ padding: "6px 10px", fontSize: 10, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", borderBottom: "1px solid #2d2d3d" }}>
            Staff Portal Navigation
          </div>
          {filteredPortals.length > 0 ? (
            filteredPortals.map(p => (
              <div
                key={p.id}
                onClick={handleSelect}
                style={{
                  padding: "10px 12px", display: "flex", alignItems: "center", gap: 10,
                  cursor: "pointer", transition: "background 0.2s", borderBottom: "1px solid #2d2d3d"
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = "#232338"}
                onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
              >
                <span style={{ fontSize: 16 }}>{p.icon}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#f8fafc" }}>{p.name}</div>
                  <div style={{ fontSize: 10, color: "#94a3b8" }}>{p.desc}</div>
                </div>
                <span style={{ fontSize: 10, color: "#3b82f6", fontWeight: 700 }}>Go to /admin →</span>
              </div>
            ))
          ) : (
            <div style={{ padding: 12, fontSize: 12, color: "#64748b", textAlign: "center" }}>
              No staff portal matches "{searchTerm}". Click Admin or HR to go to /admin.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Student Landing Page Component ────────────────────────────────────────────
function StudentLandingPage({ onNavigateToAdmin, onOpenStudentAuth, opportunities }) {
  return (
    <div style={{ minHeight: "100vh", background: "#0f0f1a", color: "#e2e8f0", fontFamily: "'Inter', sans-serif" }}>
      {/* Header */}
      <header style={{
        background: "#141423", borderBottom: "1px solid #2d2d3d", padding: "16px 32px",
        display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 38, height: 38, borderRadius: 10, background: "linear-gradient(135deg, #10b981, #6366f1)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, color: "#fff", fontSize: 18 }}>
            DP
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f8fafc" }}>DevPulse AI — Student Platform</h1>
            <span style={{ fontSize: 12, color: "#94a3b8" }}>Career & Internship Experience for Engineers</span>
          </div>
        </div>

        {/* Header Right */}
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <button
            onClick={onOpenStudentAuth}
            style={{ background: "#10b981", color: "#fff", border: "none", borderRadius: 8, padding: "8px 18px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}
          >
            🎓 Student Login / Register
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <div style={{ background: "linear-gradient(180deg, #141423 0%, #0f0f1a 100%)", borderBottom: "1px solid #2d2d3d", padding: "60px 32px", textAlign: "center" }}>
        <div style={{ display: "inline-block", background: "rgba(16,185,129,0.15)", color: "#10b981", border: "1px solid rgba(16,185,129,0.3)", borderRadius: 20, padding: "6px 14px", fontSize: 12, fontWeight: 700, marginBottom: 16 }}>
          ⚡ Verified Internships & Hands-on Projects
        </div>
        <h1 style={{ fontSize: 36, fontWeight: 800, color: "#f8fafc", margin: "0 0 16px 0", letterSpacing: "-0.02em" }}>
          Accelerate Your Developer Journey with DevPulse AI
        </h1>
        <p style={{ maxWidth: 640, margin: "0 auto 32px auto", fontSize: 15, color: "#94a3b8", lineHeight: 1.6 }}>
          Connect with top recruiters, build production-grade projects, track your real-time performance, and earn verified certificates.
        </p>

        <div style={{ display: "flex", justifyContent: "center", gap: 16 }}>
          <button
            onClick={onOpenStudentAuth}
            style={{ background: "linear-gradient(135deg, #10b981, #059669)", color: "#fff", border: "none", borderRadius: 8, padding: "12px 28px", fontSize: 14, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 14px rgba(16,185,129,0.4)" }}
          >
            Explore Opportunities & Register
          </button>
        </div>
      </div>

      {/* Featured Opportunities Section */}
      <div style={{ maxWidth: 1200, margin: "40px auto", padding: "0 24px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, color: "#f8fafc" }}>Active Opportunities</h2>
            <p style={{ margin: "4px 0 0 0", fontSize: 13, color: "#94a3b8" }}>Browse open internships, projects, and hackathons</p>
          </div>
          <button onClick={onOpenStudentAuth} style={{ background: "#1e1e2e", border: "1px solid #2d2d3d", color: "#a855f7", borderRadius: 6, padding: "6px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
            Sign In to Apply →
          </button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 20 }}>
          {(opportunities || []).length > 0 ? (
            opportunities.map((opp) => (
              <div key={opp.id} style={{ background: "#181826", border: "1px solid #2d2d3d", borderRadius: 12, padding: 20, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                    <h3 style={{ margin: 0, fontSize: 16, color: "#f8fafc", fontWeight: 700 }}>{opp.title}</h3>
                    <span style={{ background: "rgba(99,102,241,0.15)", color: "#818cf8", padding: "2px 8px", borderRadius: 12, fontSize: 10, fontWeight: 700, border: "1px solid rgba(99,102,241,0.3)" }}>
                      {opp.work_mode?.toUpperCase() || "REMOTE"}
                    </span>
                  </div>
                  <div style={{ fontSize: 13, color: "#a78bfa", fontWeight: 600, marginBottom: 8 }}>🏢 {opp.organization}</div>
                  <p style={{ fontSize: 12, color: "#94a3b8", lineHeight: 1.5, margin: "0 0 16px 0" }}>{opp.description}</p>
                </div>
                <div style={{ borderTop: "1px solid #2d2d3d", paddingTop: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 12, color: "#10b981", fontWeight: 700 }}>💰 {opp.stipend || "Stipend Available"}</span>
                  <button onClick={onOpenStudentAuth} style={{ background: "#6366f1", color: "#fff", border: "none", borderRadius: 6, padding: "6px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
                    Apply Now
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div style={{ gridColumn: "1 / -1", padding: 32, background: "#181826", borderRadius: 12, textAlign: "center", color: "#94a3b8" }}>
              Loading active student opportunities...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Common Admin/HR Login View Component ──────────────────────────────────────
function CommonAdminHRLoginView({ onLoginSuccess, onNavigateHome }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await authApi.login(email, password);
      setAuthToken(res.access_token);
      onLoginSuccess(res.user);
    } catch (err) {
      setError(err.message || "Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickRoleLogin = async (loginEmail) => {
    setLoading(true);
    setError(null);
    try {
      const res = await authApi.login(loginEmail, "Password123!");
      setAuthToken(res.access_token);
      onLoginSuccess(res.user);
    } catch (err) {
      setError(err.message || "Quick login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: "100vh", background: "#0f0f1a", color: "#e2e8f0",
      display: "flex", alignItems: "center", justifyContent: "center", padding: 24,
      fontFamily: "'Inter', sans-serif"
    }}>
      <div style={{
        maxWidth: 460, width: "100%", background: "#181826", border: "1px solid #2d2d3d",
        borderRadius: 16, padding: 36, boxShadow: "0 12px 40px rgba(0,0,0,0.5)"
      }}>
        <button
          onClick={onNavigateHome}
          style={{ background: "transparent", border: "none", color: "#818cf8", fontSize: 13, fontWeight: 600, cursor: "pointer", marginBottom: 20, display: "flex", alignItems: "center", gap: 6 }}
        >
          ← Return to Student Landing Page
        </button>

        <div style={{ width: 52, height: 52, borderRadius: 14, background: "linear-gradient(135deg, #6366f1, #a855f7)", margin: "0 auto 16px auto", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, color: "#fff" }}>
          ⚡
        </div>
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800, textAlign: "center", color: "#f8fafc" }}>
          Admin & HR Staff Portal
        </h2>
        <p style={{ fontSize: 13, color: "#94a3b8", textAlign: "center", margin: "8px 0 24px 0" }}>
          Sign in with your staff account. Role detection automatically routes ADMIN to Admin Dashboard and HR to HR Portal.
        </p>

        {error && <ErrorMsg msg={error} />}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#cbd5e1", marginBottom: 6 }}>Staff Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. rahul.sharma@example.com or hr@example.com"
              required
              style={{
                width: "100%", padding: 12, background: "#0f0f1a", border: "1px solid #2d2d3d",
                borderRadius: 8, color: "#f8fafc", fontSize: 13, outline: "none"
              }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#cbd5e1", marginBottom: 6 }}>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              style={{
                width: "100%", padding: 12, background: "#0f0f1a", border: "1px solid #2d2d3d",
                borderRadius: 8, color: "#f8fafc", fontSize: 13, outline: "none"
              }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              width: "100%", padding: 14, background: "linear-gradient(135deg, #6366f1, #4f46e5)", color: "#fff",
              border: "none", borderRadius: 8, fontSize: 14, fontWeight: 700, cursor: loading ? "wait" : "pointer",
              marginTop: 8
            }}
          >
            {loading ? "Authenticating..." : "Sign In to Staff Portal"}
          </button>
        </form>

        <div style={{ borderTop: "1px solid #2d2d3d", marginTop: 24, paddingTop: 20 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", marginBottom: 12, textAlign: "center" }}>
            Quick Staff 1-Click Login
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button
              onClick={() => handleQuickRoleLogin("rahul.sharma@example.com")}
              style={{ flex: 1, padding: 10, background: "#10101c", border: "1px solid #6366f155", color: "#818cf8", borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer" }}
            >
              ⚡ Login as Admin
            </button>
            <button
              onClick={() => handleQuickRoleLogin("hr@example.com")}
              style={{ flex: 1, padding: 10, background: "#10101c", border: "1px solid #a855f755", color: "#c084fc", borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer" }}
            >
              👔 Login as HR
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Admin Dashboard Container Component ───────────────────────────────────────
function AdminDashboardView({ activeTab, setActiveTab, user, onLogout, onQuickLogin, onOpenAuth, onImpersonateHR, onNavigateHome }) {
  const [filters, setFilters] = useState({ start_date: "", end_date: "", user_id: "", project_id: "" });

  return (
    <div style={{
      minHeight: "100vh", background: "#0f0f1a", color: "#e2e8f0",
      fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
      padding: "24px 32px", boxSizing: "border-box"
    }}>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 6px; } ::-webkit-scrollbar-track { background: #0f0f1a; }
        ::-webkit-scrollbar-thumb { background: #2d2d3d; border-radius: 3px; }
      `}</style>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <button
          onClick={onNavigateHome}
          style={{ background: "#181826", border: "1px solid #2d2d3d", color: "#818cf8", borderRadius: 6, padding: "6px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
        >
          🎓 Student Landing Page (/)
        </button>
      </div>

      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        onLogout={onLogout}
        onQuickLogin={onQuickLogin}
        onOpenAuth={onOpenAuth}
      />

      {activeTab === "dashboard" && <DashboardView filters={filters} setFilters={setFilters} />}
      {activeTab === "projects" && <ProjectsView />}
      {activeTab === "tasks" && <TasksView />}
      {activeTab === "hr_management" && <AdminHRView onOpenHRPortal={onImpersonateHR} />}
      {activeTab === "analytics" && <AnalyticsView />}
      {activeTab === "ai" && <AIWorkspaceView />}
      {activeTab === "team" && <TeamView />}
    </div>
  );
}

// ── Main Application Component ────────────────────────────────────────────────
export default function App() {
  const [currentPath, setCurrentPath] = useState(window.location.pathname);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [user, setUser] = useState(null);
  const [adminBackup, setAdminBackup] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [opportunities, setOpportunities] = useState([]);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (getAuthToken()) {
      authApi.getMe().then(setUser).catch(() => setAuthToken(""));
    }
    opportunitiesApi.list().then(res => setOpportunities(res.items || [])).catch(() => {});
  }, []);

  const navigateTo = (path) => {
    window.history.pushState({}, "", path);
    setCurrentPath(path);
  };

  const handleLogout = () => {
    setAuthToken("");
    setUser(null);
    setAdminBackup(null);
    navigateTo("/");
  };

  const handleQuickLogin = async (email) => {
    try {
      const res = await authApi.login(email, "Password123!");
      setAuthToken(res.access_token);
      setUser(res.user);
    } catch (err) {
      alert("Login failed: " + err.message);
    }
  };

  const handleImpersonateHR = async (hr) => {
    try {
      const res = await adminHrApi.impersonate(hr.id);
      setAdminBackup({
        token: getAuthToken(),
        user: user
      });
      setAuthToken(res.data.access_token);
      setUser(res.data.user);
    } catch (err) {
      alert("Impersonation failed: " + err.message);
    }
  };

  const handleReturnToAdmin = () => {
    if (adminBackup) {
      setAuthToken(adminBackup.token);
      setUser(adminBackup.user);
      setAdminBackup(null);
      setActiveTab("hr_management");
    } else {
      handleQuickLogin("rahul.sharma@example.com");
    }
    navigateTo("/admin");
  };

  // ── ROUTE 1: /admin (Unified Admin & HR Staff Portal) ──
  if (currentPath === "/admin" || currentPath.startsWith("/admin")) {
    if (!user) {
      return (
        <CommonAdminHRLoginView
          onLoginSuccess={(u) => setUser(u)}
          onNavigateHome={() => navigateTo("/student")}
        />
      );
    }

    if (String(user.role).toLowerCase() === "student") {
      return (
        <div style={{ minHeight: "100vh", background: "#0f0f1a", color: "#e2e8f0", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div style={{ maxWidth: 440, background: "#181826", border: "1px solid #ef444455", borderRadius: 16, padding: 32, textAlign: "center" }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>⚠️</div>
            <h3 style={{ margin: 0, color: "#f87171" }}>Staff Portal Access Restricted</h3>
            <p style={{ fontSize: 13, color: "#94a3b8", margin: "12px 0 24px 0" }}>
              Your account is registered as a Student. Access to the Admin/HR staff portal requires staff credentials.
            </p>
            <div style={{ display: "flex", gap: 12 }}>
              <button onClick={() => navigateTo("/student")} style={{ flex: 1, padding: 12, background: "#6366f1", color: "#fff", border: "none", borderRadius: 8, fontWeight: 700, cursor: "pointer" }}>
                Go to Student Portal
              </button>
              <button onClick={handleLogout} style={{ flex: 1, padding: 12, background: "#2d2d3d", color: "#f1f5f9", border: "none", borderRadius: 8, fontWeight: 600, cursor: "pointer" }}>
                Logout
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (String(user.role).toLowerCase() === "hr") {
      return (
        <HRPortal
          user={user}
          onLogout={handleLogout}
          onReturnToAdmin={adminBackup || user.is_impersonated ? handleReturnToAdmin : null}
          isImpersonating={Boolean(adminBackup || user.is_impersonated)}
          onNavigateToAdmin={() => navigateTo("/admin")}
        />
      );
    }

    return (
      <AdminDashboardView
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        onLogout={handleLogout}
        onQuickLogin={handleQuickLogin}
        onOpenAuth={() => setShowAuthModal(true)}
        onImpersonateHR={handleImpersonateHR}
        onNavigateHome={() => navigateTo("/student")}
      />
    );
  }

  // ── ROUTE 2: /student or / (Standalone Student Portal & Landing Page) ──
  if (user && String(user.role).toLowerCase() === "student") {
    return <StudentPortal user={user} onLogout={handleLogout} onNavigateToAdmin={() => navigateTo("/admin")} />;
  }

  return (
    <>
      {user && (
        <div style={{ background: "#1e1b4b", color: "#c7d2fe", padding: "8px 24px", fontSize: 12, fontWeight: 600, display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #4338ca" }}>
          <span>💼 Logged in as Staff ({user.name} - {user.role.toUpperCase()}). Viewing Student Experience.</span>
          <button onClick={() => navigateTo("/admin")} style={{ background: "#6366f1", color: "#fff", border: "none", borderRadius: 6, padding: "4px 10px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
            Go to Staff Portal (/admin) →
          </button>
        </div>
      )}
      <StudentLandingPage
        onNavigateToAdmin={() => navigateTo("/admin")}
        onOpenStudentAuth={() => setShowAuthModal(true)}
        opportunities={opportunities}
      />
      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onAuthSuccess={(u) => setUser(u)}
        />
      )}
    </>
  );
}


