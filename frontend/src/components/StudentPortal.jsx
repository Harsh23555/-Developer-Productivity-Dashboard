import React, { useState, useEffect } from "react";
import {
  studentPlatformApi,
  opportunitiesApi,
  applicationsApi,
  submissionsApi,
  certificatesApi,
  notificationsApi,
  aiApi
} from "../api/client";

// Simple UI Helper Components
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
  const bg = variant === "primary" ? "#6366f1" : variant === "success" ? "#10b981" : variant === "danger" ? "#ef4444" : "#2d2d3d";
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        background: bg, color: "#fff", border: "none", borderRadius: 8, padding: "8px 16px",
        fontSize: 13, fontWeight: 600, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.6 : 1,
        transition: "all 0.2s ease", ...style
      }}
    >
      {children}
    </button>
  );
};

export default function StudentPortal({ user, onLogout, onNavigateToAdmin }) {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [dashboardData, setDashboardData] = useState(null);
  const [profile, setProfile] = useState(null);
  const [opportunities, setOpportunities] = useState([]);
  const [applications, setApplications] = useState([]);
  const [internships, setInternships] = useState([]);
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modals & Active Selections
  const [selectedOpp, setSelectedOpp] = useState(null);
  const [coverNote, setCoverNote] = useState("");
  const [selectedProject, setSelectedProject] = useState(null);
  const [submissionForm, setSubmissionForm] = useState({ title: "", description: "", github_url: "", live_demo_url: "", tech_stack: "" });
  const [resumeText, setResumeText] = useState("");
  const [aiAdvice, setAiAdvice] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [filterQuery, setFilterQuery] = useState("");
  const [filterMode, setFilterMode] = useState("ALL");
  const [editProfile, setEditProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({});

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [dash, prof, opps, apps, ints, projs, tsks, certs, notifs] = await Promise.allSettled([
        studentPlatformApi.getDashboard(),
        studentPlatformApi.getProfile(),
        opportunitiesApi.list(),
        studentPlatformApi.getApplications(),
        studentPlatformApi.getInternships(),
        studentPlatformApi.getProjects(),
        studentPlatformApi.getTasks(),
        studentPlatformApi.getCertificates(),
        studentPlatformApi.getNotifications()
      ]);

      if (dash.status === "fulfilled") setDashboardData(dash.value);
      if (prof.status === "fulfilled") {
        setProfile(prof.value);
        setProfileForm(prof.value || {});
      }
      if (opps.status === "fulfilled") setOpportunities(opps.value.items || []);
      if (apps.status === "fulfilled") setApplications(apps.value.items || []);
      if (ints.status === "fulfilled") setInternships(ints.value.items || []);
      if (projs.status === "fulfilled") setProjects(projs.value.items || []);
      if (tsks.status === "fulfilled") setTasks(tsks.value.items || []);
      if (certs.status === "fulfilled") setCertificates(certs.value.items || []);
      if (notifs.status === "fulfilled") setNotifications(notifs.value.items || []);
    } catch (err) {
      console.error("Error loading student data", err);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async () => {
    if (!selectedOpp) return;
    try {
      await applicationsApi.apply(selectedOpp.id, coverNote);
      alert("Application submitted successfully!");
      setSelectedOpp(null);
      setCoverNote("");
      loadAllData();
    } catch (err) {
      alert("Application failed: " + err.message);
    }
  };

  const handleSubmitProject = async (e) => {
    e.preventDefault();
    if (!selectedProject) return;
    try {
      await submissionsApi.submit({
        project_id: selectedProject.id,
        ...submissionForm
      });
      alert("Project submitted for mentor review!");
      setSelectedProject(null);
      setSubmissionForm({ title: "", description: "", github_url: "", live_demo_url: "", tech_stack: "" });
      loadAllData();
    } catch (err) {
      alert("Submission failed: " + err.message);
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    try {
      await studentPlatformApi.updateProfile(profileForm);
      alert("Profile updated!");
      setEditProfile(false);
      loadAllData();
    } catch (err) {
      alert("Profile update failed: " + err.message);
    }
  };

  const handleGetAiAdvice = async () => {
    setAiLoading(true);
    try {
      const advice = await aiApi.resumeAdvice(resumeText || profile?.skills || "Python, React, FastAPI");
      setAiAdvice(advice);
    } catch (err) {
      alert("AI advice generation failed: " + err.message);
    } finally {
      setAiLoading(false);
    }
  };

  const filteredOpps = opportunities.filter(o => {
    const matchesQ = !filterQuery || o.title.toLowerCase().includes(filterQuery.toLowerCase()) || o.skills_required?.toLowerCase().includes(filterQuery.toLowerCase());
    const matchesMode = filterMode === "ALL" || o.work_mode?.toUpperCase() === filterMode;
    return matchesQ && matchesMode;
  });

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
        <h2>Loading Student Portal...</h2>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "#0f0f1a", color: "#e2e8f0", fontFamily: "'Inter', sans-serif" }}>
      
      {/* ── Top Header Navigation ── */}
      <header style={{
        background: "#141423", borderBottom: "1px solid #2d2d3d", padding: "16px 32px",
        display: "flex", justifyContent: "space-between", alignItems: "center"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: "linear-gradient(135deg, #6366f1, #a855f7)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800 }}>
            DP
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f8fafc" }}>DevPulse AI — Student Portal</h1>
            <span style={{ fontSize: 12, color: "#94a3b8" }}>Welcome back, {user?.name || profile?.name || "Student"}!</span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          {onNavigateToAdmin && (
            <button
              onClick={onNavigateToAdmin}
              style={{ background: "#181826", border: "1px solid #3b82f6", color: "#60a5fa", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
            >
              👔 Staff Portal (/admin)
            </button>
          )}
          <Badge color="#10b981" bg="rgba(16,185,129,0.15)">Role: STUDENT</Badge>
          <Button variant="danger" onClick={onLogout}>Logout</Button>
        </div>
      </header>

      {/* ── Student Journey Timeline Bar ── */}
      <div style={{ background: "#18182a", borderBottom: "1px solid #2d2d3d", padding: "12px 32px" }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", marginBottom: 8 }}>Student Journey Flow</div>
        <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
          {["Registered", "Profile Ready", "Applied", "Under Review", "Shortlisted", "Interview", "Hired", "Internship Active", "Project Submitted", "Certificate Issued"].map((step, idx) => {
            const isCompleted = idx <= (applications.length > 0 ? 3 : 1);
            return (
              <div key={idx} style={{
                background: isCompleted ? "rgba(99,102,241,0.2)" : "#10101c",
                border: `1px solid ${isCompleted ? "#6366f1" : "#2d2d3d"}`,
                borderRadius: 20, padding: "4px 12px", fontSize: 11, fontWeight: 600, color: isCompleted ? "#818cf8" : "#64748b",
                whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 6
              }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: isCompleted ? "#818cf8" : "#64748b" }} />
                {step}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Main Layout with Sidebar Tabs ── */}
      <div style={{ display: "flex", padding: "24px 32px", gap: 24, maxWidth: 1400, margin: "0 auto" }}>
        
        {/* Sidebar Nav */}
        <div style={{ width: 220, flexShrink: 0 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {[
              { id: "dashboard", label: "Dashboard", icon: "📊" },
              { id: "opportunities", label: "Opportunities", icon: "🚀", count: opportunities.length },
              { id: "applications", label: "My Applications", icon: "📝", count: applications.length },
              { id: "internships", label: "Internships & Hired", icon: "💼", count: internships.length },
              { id: "projects", label: "My Projects", icon: "💻", count: projects.length },
              { id: "tasks", label: "My Tasks", icon: "✅", count: tasks.length },
              { id: "ai_assistant", label: "AI Career Assistant", icon: "🤖" },
              { id: "certificates", label: "Certificates", icon: "🏆", count: certificates.length },
              { id: "notifications", label: "Notifications", icon: "🔔", count: notifications.filter(n => !n.is_read).length },
              { id: "profile", label: "Profile & Resume", icon: "👤" },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  background: activeTab === tab.id ? "#6366f1" : "transparent",
                  color: activeTab === tab.id ? "#ffffff" : "#94a3b8",
                  border: "none", borderRadius: 8, padding: "10px 14px", fontSize: 13, fontWeight: 600,
                  cursor: "pointer", textAlign: "left", transition: "all 0.2s"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span>{tab.icon}</span>
                  <span>{tab.label}</span>
                </div>
                {tab.count !== undefined && tab.count > 0 && (
                  <span style={{
                    background: activeTab === tab.id ? "rgba(255,255,255,0.25)" : "#2d2d3d",
                    color: "#fff", fontSize: 11, padding: "2px 6px", borderRadius: 10
                  }}>
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Content Area */}
        <div style={{ flex: 1 }}>
          
          {/* TAB 1: DASHBOARD */}
          {activeTab === "dashboard" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
                <Card>
                  <div style={{ fontSize: 12, color: "#94a3b8" }}>Total Applications</div>
                  <div style={{ fontSize: 28, fontWeight: 800, color: "#818cf8", marginTop: 4 }}>{applications.length}</div>
                </Card>
                <Card>
                  <div style={{ fontSize: 12, color: "#94a3b8" }}>Active Internships</div>
                  <div style={{ fontSize: 28, fontWeight: 800, color: "#10b981", marginTop: 4 }}>{internships.length}</div>
                </Card>
                <Card>
                  <div style={{ fontSize: 12, color: "#94a3b8" }}>Assigned Projects</div>
                  <div style={{ fontSize: 28, fontWeight: 800, color: "#f59e0b", marginTop: 4 }}>{projects.length}</div>
                </Card>
                <Card>
                  <div style={{ fontSize: 12, color: "#94a3b8" }}>Tasks Completed</div>
                  <div style={{ fontSize: 28, fontWeight: 800, color: "#ec4899", marginTop: 4 }}>
                    {tasks.filter(t => t.status === "completed").length} / {tasks.length}
                  </div>
                </Card>
              </div>

              {/* Profile Overview Card */}
              <Card style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16 }}>{profile?.name || user?.name}</h3>
                  <div style={{ fontSize: 13, color: "#94a3b8", marginTop: 2 }}>{profile?.college || "University"} • {profile?.course || "Computer Science"}</div>
                  <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
                    {profile?.skills?.split(",").map((sk, i) => (
                      <Badge key={i} color="#a78bfa" bg="rgba(167,139,250,0.15)">{sk.trim()}</Badge>
                    ))}
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 12, color: "#94a3b8" }}>Profile Completion</div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: "#10b981" }}>{profile?.completion_percentage || 85}%</div>
                </div>
              </Card>

              {/* Featured Opportunities */}
              <Card>
                <h3 style={{ margin: "0 0 16px 0", fontSize: 16 }}>Recommended Opportunities for You</h3>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14 }}>
                  {opportunities.slice(0, 3).map(opp => (
                    <div key={opp.id} style={{ background: "#10101c", border: "1px solid #2d2d3d", borderRadius: 10, padding: 14 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                        <div style={{ fontWeight: 700, fontSize: 14, color: "#f8fafc" }}>{opp.title}</div>
                        <Badge color="#818cf8">{opp.work_mode}</Badge>
                      </div>
                      <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 4 }}>{opp.organization} • {opp.stipend}</div>
                      <div style={{ fontSize: 11, color: "#64748b", marginTop: 8 }}>Skills: {opp.skills_required}</div>
                      <Button style={{ width: "100%", marginTop: 12 }} onClick={() => setSelectedOpp(opp)}>View & Apply</Button>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}

          {/* TAB 2: OPPORTUNITIES */}
          {activeTab === "opportunities" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <input
                  type="text"
                  placeholder="Search opportunities by title or skills..."
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  style={{
                    flex: 1, background: "#181826", border: "1px solid #2d2d3d", borderRadius: 8,
                    padding: "10px 14px", color: "#fff", fontSize: 13
                  }}
                />
                <select
                  value={filterMode}
                  onChange={(e) => setFilterMode(e.target.value)}
                  style={{
                    background: "#181826", border: "1px solid #2d2d3d", borderRadius: 8,
                    padding: "10px 14px", color: "#fff", fontSize: 13
                  }}
                >
                  <option value="ALL">All Work Modes</option>
                  <option value="REMOTE">Remote</option>
                  <option value="HYBRID">Hybrid</option>
                  <option value="ONSITE">On-Site</option>
                </select>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
                {filteredOpps.map(opp => (
                  <Card key={opp.id}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <div style={{ fontWeight: 700, fontSize: 15, color: "#f8fafc" }}>{opp.title}</div>
                      <Badge color="#818cf8">{opp.work_mode}</Badge>
                    </div>
                    <div style={{ fontSize: 13, color: "#94a3b8", marginTop: 4 }}>{opp.organization}</div>
                    <div style={{ display: "flex", gap: 10, fontSize: 12, color: "#10b981", marginTop: 8 }}>
                      <span>💰 {opp.stipend}</span>
                      <span>⏱️ {opp.duration}</span>
                    </div>
                    <p style={{ fontSize: 12, color: "#94a3b8", margin: "10px 0" }}>{opp.description}</p>
                    <div style={{ fontSize: 11, color: "#64748b" }}>Required Skills: {opp.skills_required}</div>
                    <Button style={{ width: "100%", marginTop: 12 }} onClick={() => setSelectedOpp(opp)}>View & Apply</Button>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: APPLICATIONS */}
          {activeTab === "applications" && (
            <Card>
              <h3 style={{ margin: "0 0 16px 0", fontSize: 16 }}>My Applications</h3>
              {applications.length === 0 ? (
                <div style={{ textAlign: "center", color: "#94a3b8", padding: 30 }}>You have not applied for any opportunities yet.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {applications.map(app => (
                    <div key={app.id} style={{ background: "#10101c", border: "1px solid #2d2d3d", borderRadius: 10, padding: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14, color: "#f8fafc" }}>{app.opportunity_title}</div>
                        <div style={{ fontSize: 12, color: "#94a3b8" }}>{app.organization} • Applied on {new Date(app.applied_at).toLocaleDateString()}</div>
                        {app.interview_time && (
                          <div style={{ fontSize: 12, color: "#f59e0b", marginTop: 4 }}>📅 Interview Scheduled: {app.interview_time}</div>
                        )}
                        {app.feedback && (
                          <div style={{ fontSize: 12, color: "#a78bfa", marginTop: 4 }}>💬 Feedback: {app.feedback}</div>
                        )}
                      </div>
                      <Badge color={getStatusColor(app.status)}>{String(app.status).toUpperCase()}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* TAB 4: INTERNSHIPS & HIRED */}
          {activeTab === "internships" && (
            <Card>
              <h3 style={{ margin: "0 0 16px 0", fontSize: 16 }}>Active Internships & Hired Roles</h3>
              {internships.length === 0 ? (
                <div style={{ textAlign: "center", color: "#94a3b8", padding: 30 }}>No active internships at the moment.</div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
                  {internships.map(i => (
                    <div key={i.id} style={{ background: "#10101c", border: "1px solid #2d2d3d", borderRadius: 10, padding: 16 }}>
                      <div style={{ fontWeight: 700, fontSize: 15, color: "#f8fafc" }}>{i.title}</div>
                      <Badge color="#10b981" style={{ marginTop: 6 }}>{String(i.status).toUpperCase()}</Badge>
                      <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 10 }}>Progress: {i.progress_percentage}%</div>
                      <div style={{ background: "#2d2d3d", borderRadius: 4, height: 6, width: "100%", marginTop: 4 }}>
                        <div style={{ background: "#10b981", height: "100%", borderRadius: 4, width: `${i.progress_percentage}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* TAB 5: MY PROJECTS */}
          {activeTab === "projects" && (
            <Card>
              <h3 style={{ margin: "0 0 16px 0", fontSize: 16 }}>Assigned Projects & Submissions</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {projects.map(p => (
                  <div key={p.id} style={{ background: "#10101c", border: "1px solid #2d2d3d", borderRadius: 10, padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 15, color: "#f8fafc" }}>{p.name}</div>
                      <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>{p.description}</div>
                      {p.submission && (
                        <div style={{ fontSize: 12, color: "#818cf8", marginTop: 6 }}>
                          Submission Status: <strong>{p.submission.status}</strong>
                          {p.submission.mentor_feedback && <span> • Mentor: {p.submission.mentor_feedback}</span>}
                        </div>
                      )}
                    </div>
                    <Button onClick={() => setSelectedProject(p)}>
                      {p.submission ? "Update Submission" : "Submit Project"}
                    </Button>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* TAB 6: MY TASKS */}
          {activeTab === "tasks" && (
            <Card>
              <h3 style={{ margin: "0 0 16px 0", fontSize: 16 }}>Assigned Tasks</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {tasks.map(t => (
                  <div key={t.id} style={{ background: "#10101c", border: "1px solid #2d2d3d", borderRadius: 8, padding: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14, color: "#f8fafc" }}>{t.title}</div>
                      <div style={{ fontSize: 12, color: "#94a3b8" }}>{t.description || "No description"}</div>
                    </div>
                    <Badge color={getStatusColor(t.status)}>{String(t.status).toUpperCase()}</Badge>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* TAB 7: AI ASSISTANT */}
          {activeTab === "ai_assistant" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <Card>
                <h3 style={{ margin: "0 0 12px 0", fontSize: 16 }}>🤖 AI Career & Resume Reviewer</h3>
                <p style={{ fontSize: 12, color: "#94a3b8" }}>Paste your skills or resume summary below to get AI recommendations for candidate improvement and opportunity matching.</p>
                <textarea
                  rows={4}
                  placeholder="Paste your skills, experience, or resume text here..."
                  value={resumeText}
                  onChange={(e) => setResumeText(e.target.value)}
                  style={{ width: "100%", background: "#10101c", border: "1px solid #2d2d3d", borderRadius: 8, padding: 12, color: "#fff", fontSize: 13, boxSizing: "border-box" }}
                />
                <Button style={{ marginTop: 12 }} onClick={handleGetAiAdvice} disabled={aiLoading}>
                  {aiLoading ? "Analyzing with AI..." : "Generate AI Career Advice"}
                </Button>
              </Card>

              {aiAdvice && (
                <Card style={{ border: "1px solid #6366f1" }}>
                  <h4 style={{ margin: "0 0 10px 0", color: "#818cf8" }}>AI Analysis Output</h4>
                  <pre style={{ background: "#10101c", padding: 14, borderRadius: 8, color: "#e2e8f0", fontSize: 13, whitespace: "pre-wrap" }}>
                    {JSON.stringify(aiAdvice, null, 2)}
                  </pre>
                </Card>
              )}
            </div>
          )}

          {/* TAB 8: CERTIFICATES */}
          {activeTab === "certificates" && (
            <Card>
              <h3 style={{ margin: "0 0 16px 0", fontSize: 16 }}>Issued Certificates</h3>
              {certificates.length === 0 ? (
                <div style={{ textAlign: "center", color: "#94a3b8", padding: 30 }}>No certificates issued yet. Complete an internship or project to earn a certificate!</div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
                  {certificates.map(c => (
                    <div key={c.id} style={{ background: "#10101c", border: "1px solid #2d2d3d", borderRadius: 10, padding: 16, textAlign: "center" }}>
                      <div style={{ fontSize: 32 }}>🏆</div>
                      <div style={{ fontWeight: 700, fontSize: 15, color: "#f8fafc", marginTop: 8 }}>{c.title}</div>
                      <div style={{ fontSize: 12, color: "#10b981", fontWeight: 700, marginTop: 4 }}>{c.certificate_code}</div>
                      <div style={{ fontSize: 11, color: "#64748b", marginTop: 6 }}>Issued on {new Date(c.issue_date).toLocaleDateString()}</div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* TAB 9: NOTIFICATIONS */}
          {activeTab === "notifications" && (
            <Card>
              <h3 style={{ margin: "0 0 16px 0", fontSize: 16 }}>Notifications Center</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {notifications.map(n => (
                  <div key={n.id} style={{ background: n.is_read ? "#10101c" : "rgba(99,102,241,0.1)", border: "1px solid #2d2d3d", borderRadius: 8, padding: 12 }}>
                    <div style={{ fontWeight: 600, fontSize: 14, color: "#f8fafc" }}>{n.title}</div>
                    <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>{n.message}</div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* TAB 10: PROFILE */}
          {activeTab === "profile" && (
            <Card>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <h3 style={{ margin: 0, fontSize: 16 }}>Student Profile</h3>
                <Button onClick={() => setEditProfile(true)}>Edit Profile</Button>
              </div>

              {!editProfile ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <div><strong>College / University:</strong> {profile?.college}</div>
                  <div><strong>Course:</strong> {profile?.course}</div>
                  <div><strong>Graduation Year:</strong> {profile?.graduation_year}</div>
                  <div><strong>Skills:</strong> {profile?.skills}</div>
                  <div><strong>GitHub:</strong> <a href={profile?.github_url} target="_blank" rel="noreferrer" style={{ color: "#818cf8" }}>{profile?.github_url}</a></div>
                </div>
              ) : (
                <form onSubmit={handleUpdateProfile} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <input type="text" placeholder="College" value={profileForm.college || ""} onChange={e => setProfileForm({ ...profileForm, college: e.target.value })} style={{ padding: 8, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
                  <input type="text" placeholder="Course" value={profileForm.course || ""} onChange={e => setProfileForm({ ...profileForm, course: e.target.value })} style={{ padding: 8, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
                  <input type="text" placeholder="Skills (comma separated)" value={profileForm.skills || ""} onChange={e => setProfileForm({ ...profileForm, skills: e.target.value })} style={{ padding: 8, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
                  <input type="text" placeholder="GitHub URL" value={profileForm.github_url || ""} onChange={e => setProfileForm({ ...profileForm, github_url: e.target.value })} style={{ padding: 8, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
                  <div style={{ display: "flex", gap: 8 }}>
                    <Button type="submit" variant="success">Save Changes</Button>
                    <Button type="button" variant="danger" onClick={() => setEditProfile(false)}>Cancel</Button>
                  </div>
                </form>
              )}
            </Card>
          )}

        </div>
      </div>

      {/* ── APPLY MODAL ── */}
      {selectedOpp && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#181826", border: "1px solid #2d2d3d", borderRadius: 12, padding: 24, width: 480, maxWidth: "90%" }}>
            <h3 style={{ margin: "0 0 8px 0" }}>Apply for {selectedOpp.title}</h3>
            <p style={{ fontSize: 12, color: "#94a3b8" }}>{selectedOpp.organization} • {selectedOpp.work_mode} • {selectedOpp.stipend}</p>
            <textarea
              rows={4}
              placeholder="Why are you a good fit for this role? Add a brief cover note..."
              value={coverNote}
              onChange={e => setCoverNote(e.target.value)}
              style={{ width: "100%", background: "#10101c", border: "1px solid #2d2d3d", borderRadius: 8, padding: 10, color: "#fff", marginTop: 12, boxSizing: "border-box" }}
            />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 16 }}>
              <Button variant="danger" onClick={() => setSelectedOpp(null)}>Cancel</Button>
              <Button variant="success" onClick={handleApply}>Submit Application</Button>
            </div>
          </div>
        </div>
      )}

      {/* ── SUBMISSION MODAL ── */}
      {selectedProject && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#181826", border: "1px solid #2d2d3d", borderRadius: 12, padding: 24, width: 500, maxWidth: "90%" }}>
            <h3 style={{ margin: "0 0 12px 0" }}>Submit Project: {selectedProject.name}</h3>
            <form onSubmit={handleSubmitProject} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <input type="text" placeholder="Submission Title" required value={submissionForm.title} onChange={e => setSubmissionForm({ ...submissionForm, title: e.target.value })} style={{ padding: 8, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
              <textarea placeholder="Description / Summary of completed features" required rows={3} value={submissionForm.description} onChange={e => setSubmissionForm({ ...submissionForm, description: e.target.value })} style={{ padding: 8, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
              <input type="url" placeholder="GitHub Repository URL" required value={submissionForm.github_url} onChange={e => setSubmissionForm({ ...submissionForm, github_url: e.target.value })} style={{ padding: 8, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
              <input type="url" placeholder="Live Demo URL (optional)" value={submissionForm.live_demo_url} onChange={e => setSubmissionForm({ ...submissionForm, live_demo_url: e.target.value })} style={{ padding: 8, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
              <input type="text" placeholder="Tech Stack Used" value={submissionForm.tech_stack} onChange={e => setSubmissionForm({ ...submissionForm, tech_stack: e.target.value })} style={{ padding: 8, background: "#10101c", border: "1px solid #2d2d3d", color: "#fff", borderRadius: 6 }} />
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 12 }}>
                <Button type="button" variant="danger" onClick={() => setSelectedProject(null)}>Cancel</Button>
                <Button type="submit" variant="success">Submit for Review</Button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
