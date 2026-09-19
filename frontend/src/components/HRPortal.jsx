import React, { useState, useEffect } from "react";
import {
  opportunitiesApi,
  applicationsApi,
  internshipsApi,
  submissionsApi,
  analyticsApi
} from "../api/client";

const Card = ({ children, style = {} }) => (
  <div style={{
    background: "#181826", border: "1px solid #2d2d3d", borderRadius: 12, padding: 20,
    boxShadow: "0 4px 20px rgba(0,0,0,0.25)", color: "#e2e8f0", ...style
  }}>
    {children}
  </div>
);

const Badge = ({ children, color = "#6366f1", bg = "rgba(99,102,241,0.15)" }) => (
  <span style={{
    background: bg, color: color, padding: "4px 10px", borderRadius: 20,
    fontSize: 12, fontWeight: 600, border: `1px solid ${color}33`, display: "inline-block"
  }}>
    {children}
  </span>
);

const Button = ({ children, onClick, variant = "primary", disabled = false, style = {} }) => {
  const bg = variant === "primary" ? "#6366f1" : variant === "success" ? "#10b981" : variant === "danger" ? "#ef4444" : variant === "warning" ? "#f59e0b" : "#2d2d3d";
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        background: bg, color: "#fff", border: "none", borderRadius: 8, padding: "8px 14px",
        fontSize: 12, fontWeight: 600, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.6 : 1,
        transition: "all 0.2s ease", ...style
      }}
    >
      {children}
    </button>
  );
};

export default function HRPortal({ user, onLogout, onReturnToAdmin, isImpersonating = false, onNavigateToAdmin }) {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [opportunities, setOpportunities] = useState([]);
  const [applications, setApplications] = useState([]);
  const [internships, setInternships] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [recruitmentAnalytics, setRecruitmentAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  // New Opportunity Form
  const [oppForm, setOppForm] = useState({
    title: "", organization: user?.organization || "DevPulse Tech", type: "internship", work_mode: "remote",
    stipend: "₹15,000 / month", duration: "3 Months", skills_required: "Python, React, FastAPI", description: ""
  });

  // Action Modals
  const [interviewApp, setInterviewApp] = useState(null);
  const [interviewTime, setInterviewTime] = useState("");

  useEffect(() => {
    loadHRData();
  }, []);

  const loadHRData = async () => {
    setLoading(true);
    try {
      const [opps, apps, ints, subs, analytics] = await Promise.allSettled([
        opportunitiesApi.list(),
        applicationsApi.list(),
        internshipsApi.list(),
        submissionsApi.list(),
        analyticsApi.getRecruitment()
      ]);

      if (opps.status === "fulfilled") setOpportunities(opps.value.items || []);
      if (apps.status === "fulfilled") setApplications(apps.value.items || []);
      if (ints.status === "fulfilled") setInternships(ints.value.items || []);
      if (subs.status === "fulfilled") setSubmissions(subs.value.items || []);
      if (analytics.status === "fulfilled") setRecruitmentAnalytics(analytics.value);
    } catch (err) {
      console.error("Error loading HR data", err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateOpportunity = async (e) => {
    e.preventDefault();
    try {
      await opportunitiesApi.create(oppForm);
      alert("Opportunity created and published successfully!");
      setOppForm({ ...oppForm, title: "", description: "" });
      setActiveTab("opportunities");
      loadHRData();
    } catch (err) {
      alert("Failed to create opportunity: " + err.message);
    }
  };

  const handleUpdateAppStatus = async (appId, status, feedback = "", time = "") => {
    try {
      await applicationsApi.updateStatus(appId, status, feedback, time);
      alert(`Candidate status updated to ${status.toUpperCase()}`);
      setInterviewApp(null);
      loadHRData();
    } catch (err) {
      alert("Failed to update status: " + err.message);
    }
  };

  const handleScheduleInterview = (e) => {
    e.preventDefault();
    if (!interviewApp) return;
    handleUpdateAppStatus(interviewApp.id, "interview_scheduled", "Interview scheduled", interviewTime);
  };

  const handleReviewSubmission = async (subId, status) => {
    try {
      await submissionsApi.review(subId, status, `Reviewed as ${status} by HR/Mentor`);
      alert(`Submission marked as ${status}`);
      loadHRData();
    } catch (err) {
      alert("Review update failed: " + err.message);
    }
  };

  const getStatusColor = (status) => {
    const s = String(status).toLowerCase();
    if (s.includes("hired") || s.includes("selected") || s.includes("approved")) return "#10b981";
    if (s.includes("shortlisted") || s.includes("interview")) return "#f59e0b";
    if (s.includes("rejected")) return "#ef4444";
    return "#818cf8";
  };

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", background: "#0f0f1a", display: "flex", alignItems: "center", justifyContent: "center", color: "#a78bfa" }}>
        <h2>Loading HR & Recruiter Portal...</h2>
      </div>
    );
  }

  const isImpersonatedMode = isImpersonating || user?.is_impersonated;

  return (
    <div style={{ minHeight: "100vh", background: "#0f0f1a", color: "#e2e8f0", fontFamily: "'Inter', sans-serif" }}>
      
      {/* ── Impersonation Banner ── */}
      {isImpersonatedMode && (
        <div style={{
          background: "linear-gradient(90deg, #f59e0b, #d97706)", color: "#111827",
          padding: "10px 32px", display: "flex", justifyContent: "space-between", alignItems: "center",
          fontWeight: 700, fontSize: 13, boxShadow: "0 2px 10px rgba(0,0,0,0.3)"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 16 }}>⚡</span>
            <span>ADMIN VIEWING AS HR: <strong>{user?.name}</strong> ({user?.email}) • Authorized Impersonation Mode</span>
          </div>
          {onReturnToAdmin && (
            <button
              onClick={onReturnToAdmin}
              style={{
                background: "#111827", color: "#fff", border: "none", borderRadius: 6,
                padding: "6px 14px", fontSize: 12, fontWeight: 700, cursor: "pointer"
              }}
            >
              🔙 Return to Admin Dashboard
            </button>
          )}
        </div>
      )}

      {/* ── Top Navigation Bar ── */}
      <header style={{
        background: "#141423", borderBottom: "1px solid #2d2d3d", padding: "16px 32px",
        display: "flex", justifyContent: "space-between", alignItems: "center"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: "linear-gradient(135deg, #10b981, #3b82f6)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800 }}>
            HR
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f8fafc" }}>DevPulse AI — HR & Recruitment Portal</h1>
            <span style={{ fontSize: 12, color: "#94a3b8" }}>Recruiter Dashboard • {user?.name || "HR Manager"} ({user?.email})</span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <a
            href="/"
            onClick={(e) => { e.preventDefault(); window.history.pushState({}, '', '/'); window.dispatchEvent(new Event('popstate')); }}
            style={{ color: "#818cf8", fontSize: 12, fontWeight: 600, textDecoration: "none" }}
          >
            🎓 Student Landing Page (/)
          </a>
          <Button variant="success" onClick={() => setActiveTab("create_opp")}>+ Create Opportunity</Button>
          {isImpersonatedMode && onReturnToAdmin ? (
            <Button variant="warning" onClick={onReturnToAdmin}>Return to Admin</Button>
          ) : (
            <Button variant="danger" onClick={onLogout}>Logout</Button>
          )}
        </div>
      </header>

      {/* ── Navigation Tabs ── */}
      <div style={{ background: "#18182a", borderBottom: "1px solid #2d2d3d", padding: "0 32px", display: "flex", gap: 18, overflowX: "auto" }}>
        {[
          { id: "dashboard", label: "HR Dashboard", icon: "📊" },
          { id: "opportunities", label: "Opportunities", icon: "🚀", count: opportunities.length },
          { id: "create_opp", label: "Create Opportunity", icon: "➕" },
          { id: "applications", label: "Applications", icon: "📋", count: applications.length },
          { id: "candidates", label: "Candidates", icon: "👥" },
          { id: "shortlisted", label: "Shortlisted", icon: "⭐" },
          { id: "interviews", label: "Interviews", icon: "📅" },
          { id: "hiring", label: "Hiring", icon: "🎉" },
          { id: "internships", label: "Internships", icon: "💼", count: internships.length },
          { id: "projects", label: "Projects", icon: "💻", count: submissions.length },
          { id: "analytics", label: "Analytics", icon: "📈" },
          { id: "profile", label: "HR Profile", icon: "👤" },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            style={{
              background: "transparent", color: activeTab === t.id ? "#10b981" : "#94a3b8",
              border: "none", borderBottom: `2px solid ${activeTab === t.id ? "#10b981" : "transparent"}`,
              padding: "14px 4px", fontSize: 13, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap"
            }}
          >
            <span>{t.icon}</span>
            <span>{t.label}</span>
            {t.count !== undefined && <span style={{ background: "#2d2d3d", color: "#fff", fontSize: 10, padding: "2px 6px", borderRadius: 10 }}>{t.count}</span>}
          </button>
        ))}
      </div>

      <div style={{ padding: "24px 32px", maxWidth: 1400, margin: "0 auto" }}>
        
        {/* TAB 1: HR DASHBOARD */}
        {activeTab === "dashboard" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
              <Card>
                <div style={{ fontSize: 12, color: "#94a3b8" }}>Total Opportunities</div>
                <div style={{ fontSize: 26, fontWeight: 800, color: "#818cf8", marginTop: 4 }}>{opportunities.length}</div>
              </Card>
              <Card>
                <div style={{ fontSize: 12, color: "#94a3b8" }}>Total Applications</div>
                <div style={{ fontSize: 26, fontWeight: 800, color: "#3b82f6", marginTop: 4 }}>{applications.length}</div>
              </Card>
              <Card>
                <div style={{ fontSize: 12, color: "#94a3b8" }}>Shortlisted Candidates</div>
                <div style={{ fontSize: 26, fontWeight: 800, color: "#f59e0b", marginTop: 4 }}>
                  {applications.filter(a => String(a.status).toLowerCase().includes("shortlisted")).length}
                </div>
              </Card>
              <Card>
                <div style={{ fontSize: 12, color: "#94a3b8" }}>Interviews Scheduled</div>
                <div style={{ fontSize: 26, fontWeight: 800, color: "#a855f7", marginTop: 4 }}>
                  {applications.filter(a => String(a.status).toLowerCase().includes("interview")).length}
                </div>
              </Card>
              <Card>
                <div style={{ fontSize: 12, color: "#94a3b8" }}>Hired Students</div>
                <div style={{ fontSize: 26, fontWeight: 800, color: "#10b981", marginTop: 4 }}>
                  {applications.filter(a => String(a.status).toLowerCase().includes("hired") || String(a.status).toLowerCase().includes("selected")).length}
                </div>
              </Card>
            </div>

            <Card>
              <h3 style={{ margin: "0 0 14px 0", fontSize: 16 }}>Recruitment Pipeline Overview</h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
                <div style={{ background: "#10101c", padding: 14, borderRadius: 8, border: "1px solid #2d2d3d" }}>
                  <div style={{ fontSize: 12, color: "#94a3b8" }}>New Applications</div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: "#818cf8", marginTop: 4 }}>
                    {applications.filter(a => String(a.status).toLowerCase().includes("applied")).length}
                  </div>
                </div>
                <div style={{ background: "#10101c", padding: 14, borderRadius: 8, border: "1px solid #2d2d3d" }}>
                  <div style={{ fontSize: 12, color: "#94a3b8" }}>Active Internships</div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: "#10b981", marginTop: 4 }}>{internships.length}</div>
                </div>
                <div style={{ background: "#10101c", padding: 14, borderRadius: 8, border: "1px solid #2d2d3d" }}>
                  <div style={{ fontSize: 12, color: "#94a3b8" }}>Pending Submissions Review</div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: "#f59e0b", marginTop: 4 }}>
                    {submissions.filter(s => String(s.status).toLowerCase().includes("submitted")).length}
                  </div>
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* TAB 2: OPPORTUNITIES */}
        {activeTab === "opportunities" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>Published Opportunities</h3>
              <Button variant="success" onClick={() => setActiveTab("create_opp")}>+ Create Opportunity</Button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
              {opportunities.map(opp => (
                <Card key={opp.id}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <div style={{ fontWeight: 700, fontSize: 15, color: "#f8fafc" }}>{opp.title}</div>
                    <Badge color="#10b981">{opp.work_mode}</Badge>
                  </div>
                  <div style={{ fontSize: 13, color: "#94a3b8", marginTop: 4 }}>{opp.organization} • {opp.stipend}</div>
                  <p style={{ fontSize: 12, color: "#64748b", margin: "10px 0" }}>{opp.description}</p>
                  <div style={{ fontSize: 11, color: "#a78bfa" }}>Skills: {opp.skills_required}</div>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: CREATE OPPORTUNITY */}
        {activeTab === "create_opp" && (
          <Card style={{ maxWidth: 600, margin: "0 auto" }}>
            <h3 style={{ margin: "0 0 16px 0", fontSize: 18 }}>Create & Publish New Opportunity</h3>
            <form onSubmit={handleCreateOpportunity} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>Title</label>
                <input type="text" placeholder="e.g. Full Stack Developer Intern" required value={oppForm.title} onChange={e => setOppForm({ ...oppForm, title: e.target.value })} style={{ width: "100%", padding: 10, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>Company / Organization</label>
                <input type="text" required value={oppForm.organization} onChange={e => setOppForm({ ...oppForm, organization: e.target.value })} style={{ width: "100%", padding: 10, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
              </div>
              <div style={{ display: "flex", gap: 12 }}>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>Type</label>
                  <select value={oppForm.type} onChange={e => setOppForm({ ...oppForm, type: e.target.value })} style={{ width: "100%", padding: 10, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }}>
                    <option value="internship">Internship</option>
                    <option value="job">Job</option>
                    <option value="project">Project</option>
                    <option value="training">Training</option>
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>Work Mode</label>
                  <select value={oppForm.work_mode} onChange={e => setOppForm({ ...oppForm, work_mode: e.target.value })} style={{ width: "100%", padding: 10, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }}>
                    <option value="remote">Remote</option>
                    <option value="hybrid">Hybrid</option>
                    <option value="onsite">On-Site</option>
                  </select>
                </div>
              </div>
              <div>
                <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>Stipend / Compensation</label>
                <input type="text" value={oppForm.stipend} onChange={e => setOppForm({ ...oppForm, stipend: e.target.value })} style={{ width: "100%", padding: 10, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>Duration</label>
                <input type="text" value={oppForm.duration} onChange={e => setOppForm({ ...oppForm, duration: e.target.value })} style={{ width: "100%", padding: 10, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>Required Skills</label>
                <input type="text" value={oppForm.skills_required} onChange={e => setOppForm({ ...oppForm, skills_required: e.target.value })} style={{ width: "100%", padding: 10, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>Description</label>
                <textarea rows={4} required value={oppForm.description} onChange={e => setOppForm({ ...oppForm, description: e.target.value })} style={{ width: "100%", padding: 10, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
              </div>
              <Button type="submit" variant="success" style={{ marginTop: 10, padding: 12 }}>Publish Opportunity</Button>
            </form>
          </Card>
        )}

        {/* TAB 4, 5, 6, 7, 8: APPLICATIONS & CANDIDATES PIPELINE */}
        {["applications", "candidates", "shortlisted", "interviews", "hiring"].includes(activeTab) && (
          <Card>
            <h3 style={{ margin: "0 0 16px 0", fontSize: 16 }}>
              {activeTab === "applications" && "All Student Applications"}
              {activeTab === "candidates" && "All Candidates Pipeline"}
              {activeTab === "shortlisted" && "Shortlisted Candidates"}
              {activeTab === "interviews" && "Scheduled Interviews"}
              {activeTab === "hiring" && "Selected & Hired Candidates"}
            </h3>

            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #2d2d3d", color: "#94a3b8" }}>
                    <th style={{ padding: "10px" }}>Opportunity</th>
                    <th style={{ padding: "10px" }}>Student ID</th>
                    <th style={{ padding: "10px" }}>Cover Note</th>
                    <th style={{ padding: "10px" }}>Status</th>
                    <th style={{ padding: "10px" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {applications
                    .filter(a => {
                      if (activeTab === "shortlisted") return String(a.status).toLowerCase().includes("shortlisted");
                      if (activeTab === "interviews") return String(a.status).toLowerCase().includes("interview");
                      if (activeTab === "hiring") return String(a.status).toLowerCase().includes("hired") || String(a.status).toLowerCase().includes("selected");
                      return true;
                    })
                    .map(app => (
                      <tr key={app.id} style={{ borderBottom: "1px solid #1c1c2b" }}>
                        <td style={{ padding: "12px 10px", fontWeight: 600 }}>{app.opportunity_title}</td>
                        <td style={{ padding: "12px 10px" }}>Student #{app.student_id}</td>
                        <td style={{ padding: "12px 10px", color: "#94a3b8" }}>{app.cover_note || "None"}</td>
                        <td style={{ padding: "12px 10px" }}>
                          <Badge color={getStatusColor(app.status)}>{String(app.status).toUpperCase()}</Badge>
                        </td>
                        <td style={{ padding: "12px 10px" }}>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <Button variant="warning" onClick={() => handleUpdateAppStatus(app.id, "shortlisted", "Shortlisted by HR")}>Shortlist</Button>
                            <Button variant="primary" onClick={() => setInterviewApp(app)}>Schedule Interview</Button>
                            <Button variant="success" onClick={() => handleUpdateAppStatus(app.id, "hired", "Hired!")}>Select / Hire</Button>
                            <Button variant="danger" onClick={() => handleUpdateAppStatus(app.id, "rejected", "Reject")}>Reject</Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* TAB: INTERNSHIPS TRACKER */}
        {activeTab === "internships" && (
          <Card>
            <h3 style={{ margin: "0 0 16px 0", fontSize: 16 }}>Active Internships</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
              {internships.map(i => (
                <div key={i.id} style={{ background: "#10101c", border: "1px solid #2d2d3d", borderRadius: 10, padding: 16 }}>
                  <div style={{ fontWeight: 700, fontSize: 15, color: "#f8fafc" }}>{i.title}</div>
                  <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 4 }}>Student ID #{i.student_id}</div>
                  <Badge color="#10b981" style={{ marginTop: 8 }}>{String(i.status).toUpperCase()}</Badge>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* TAB: PROJECTS */}
        {activeTab === "projects" && (
          <Card>
            <h3 style={{ margin: "0 0 16px 0", fontSize: 16 }}>Student Submissions & Projects Review</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {submissions.map(s => (
                <div key={s.id} style={{ background: "#10101c", border: "1px solid #2d2d3d", borderRadius: 10, padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15, color: "#f8fafc" }}>{s.title}</div>
                    <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>{s.student_name} • Project #{s.project_id}</div>
                    <div style={{ fontSize: 12, color: "#818cf8", marginTop: 4 }}>
                      <a href={s.github_url} target="_blank" rel="noreferrer" style={{ color: "#818cf8" }}>GitHub Repository</a>
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <Badge color={getStatusColor(s.status)}>{String(s.status).toUpperCase()}</Badge>
                    <Button variant="success" onClick={() => handleReviewSubmission(s.id, "approved")}>Approve</Button>
                    <Button variant="danger" onClick={() => handleReviewSubmission(s.id, "revision_required")}>Request Revision</Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* TAB: ANALYTICS */}
        {activeTab === "analytics" && (
          <Card>
            <h3 style={{ margin: "0 0 16px 0", fontSize: 16 }}>Recruitment Funnel & Analytics</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
              <div style={{ background: "#10101c", padding: 16, borderRadius: 8 }}>
                <div style={{ fontSize: 12, color: "#94a3b8" }}>Total Opportunities</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: "#818cf8", marginTop: 4 }}>{opportunities.length}</div>
              </div>
              <div style={{ background: "#10101c", padding: 16, borderRadius: 8 }}>
                <div style={{ fontSize: 12, color: "#94a3b8" }}>Total Applicants</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: "#3b82f6", marginTop: 4 }}>{applications.length}</div>
              </div>
              <div style={{ background: "#10101c", padding: 16, borderRadius: 8 }}>
                <div style={{ fontSize: 12, color: "#94a3b8" }}>Selection Rate</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: "#10b981", marginTop: 4 }}>
                  {applications.length ? ((applications.filter(a => String(a.status).toLowerCase().includes("hired")).length / applications.length) * 100).toFixed(1) : 0}%
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* TAB: HR PROFILE */}
        {activeTab === "profile" && (
          <Card style={{ maxWidth: 500, margin: "0 auto" }}>
            <h3 style={{ margin: "0 0 16px 0", fontSize: 18 }}>HR / Recruiter Profile</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, fontSize: 14 }}>
              <div><strong style={{ color: "#94a3b8" }}>Name:</strong> {user?.name}</div>
              <div><strong style={{ color: "#94a3b8" }}>Email:</strong> {user?.email}</div>
              <div><strong style={{ color: "#94a3b8" }}>Role:</strong> HR / Recruiter</div>
              <div><strong style={{ color: "#94a3b8" }}>Organization:</strong> {user?.organization || "DevPulse Tech"}</div>
              {isImpersonatedMode && (
                <div style={{ color: "#f59e0b", fontSize: 12, marginTop: 10 }}>
                  ⚠️ Currently active via Admin Impersonation Session.
                </div>
              )}
            </div>
          </Card>
        )}

      </div>

      {/* ── SCHEDULE INTERVIEW MODAL ── */}
      {interviewApp && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#181826", border: "1px solid #2d2d3d", borderRadius: 12, padding: 24, width: 420, maxWidth: "90%" }}>
            <h3 style={{ margin: "0 0 12px 0" }}>Schedule Candidate Interview</h3>
            <form onSubmit={handleScheduleInterview} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <input type="datetime-local" required value={interviewTime} onChange={e => setInterviewTime(e.target.value)} style={{ padding: 8, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <Button type="button" variant="danger" onClick={() => setInterviewApp(null)}>Cancel</Button>
                <Button type="submit" variant="success">Confirm & Send Invite</Button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
