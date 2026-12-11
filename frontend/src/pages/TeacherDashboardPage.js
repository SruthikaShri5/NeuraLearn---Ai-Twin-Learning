import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import api from "@/lib/api";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import {
   Brain, LogOut, GraduationCap, Users, BookOpen, BarChart3,
   TrendingUp, Award, Clock, ChevronRight, Search, Filter, Plus, Megaphone, FileText, CheckCircle, ChevronDown, X, Heart, MessageCircle, Calendar
 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import MisconceptionHeatmap from "@/components/MisconceptionHeatmap";
import ClassroomHeatmap from "@/components/ClassroomHeatmap";
import { toast } from "sonner";
import CreateClassModal from "@/components/CreateClassModal";
import CreateAssignmentModal from "@/components/CreateAssignmentModal";
import CreateLessonModal from "@/components/CreateLessonModal";
import StudentRosterTable from "@/components/StudentRosterTable";
import BroadcastMessage from "@/components/BroadcastMessage";
import MessageChat from "@/components/MessageChat";
import NotificationsDropdown from "@/components/NotificationsDropdown";
import { useClassStore } from "@/lib/classStore";

function GradeSubmissionModal({ submission, onClose, onGraded }) {
  const [score, setScore] = useState("");
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);

  const handleGrade = async () => {
    const s = parseInt(score);
    if (isNaN(s) || s < 0 || s > 100) { toast.error("Score must be 0-100"); return; }
    if (!submission.id) { toast.error("Submission ID missing — try refreshing."); return; }
    setSaving(true);
    try {
      await api.put(`/assignments/grade/${submission.id}`, { score: s, feedback });
      toast.success(`Graded: ${s}/100`);
      onGraded && onGraded();
      onClose();
    } catch { toast.error("Failed to save grade"); }
    finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div className="neura-card p-6 bg-white max-w-sm w-full mx-4" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-[#0F172A]" style={{ fontFamily: 'Fredoka, sans-serif' }}>Grade Submission</h3>
          <button onClick={onClose} className="p-1 rounded hover:bg-[#f1f5f9]"><X className="w-4 h-4" /></button>
        </div>
        <p className="text-sm text-[#64748B] mb-4">Student: <strong>{submission.studentName}</strong></p>
        <div className="mb-3">
          <label className="text-sm font-bold text-[#0F172A] block mb-1">Score (0–100)</label>
          <input type="number" min={0} max={100} value={score} onChange={e => setScore(e.target.value)}
            className="w-full h-11 px-4 border-2 border-[#E2E8F0] rounded-xl text-lg font-bold text-center"
            placeholder="85" />
        </div>
        <div className="mb-4">
          <label className="text-sm font-bold text-[#0F172A] block mb-1">Feedback (optional)</label>
          <textarea value={feedback} onChange={e => setFeedback(e.target.value)} rows={3}
            className="w-full px-4 py-2 border-2 border-[#e2e8f0] rounded-xl text-sm resize-none"
            placeholder="Great work on question 2!" />
        </div>
        <div className="flex gap-3">
          <button onClick={onClose} className="neura-btn bg-white text-[#0F172A] flex-1 h-11">Cancel</button>
          <button onClick={handleGrade} disabled={saving || !score} className="neura-btn bg-[#0D9488] text-[#0F172A] flex-1 h-11 disabled:opacity-50">
            {saving ? "Saving..." : <><CheckCircle className="w-4 h-4" /> Save Grade</>}
          </button>
        </div>
      </div>
    </div>
  );
}

function AssignmentsTabContent({ classId, onNew }) {
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [submissions, setSubmissions] = useState({});
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [gradingSubmission, setGradingSubmission] = useState(null);

  // Normalize submission so .id is always present
  const normalizeSubmission = (sub) => ({
    ...sub,
    id: sub.id || sub._id || "",
    studentName: sub.studentName || sub.student_name || "Student",
  });

  const loadAssignments = () => {
    if (!classId) return;
    api.get(`/assignments/class/${classId}`)
      .then(r => setAssignments(r.data.assignments || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadAssignments(); }, [classId]); // eslint-disable-line

  const toggleExpand = async (assignmentId) => {
    if (expandedId === assignmentId) { setExpandedId(null); return; }
    setExpandedId(assignmentId);
    if (submissions[assignmentId]) return;
    setLoadingSubmissions(true);
    try {
      const { data } = await api.get(`/assignments/submissions/${assignmentId}`);
      setSubmissions(prev => ({ ...prev, [assignmentId]: (data.submissions || []).map(normalizeSubmission) }));
    } catch {} finally { setLoadingSubmissions(false); }
  };

  if (loading) return <div className="neura-card p-8 text-center"><div className="w-8 h-8 border-4 border-[#0D9488] border-t-transparent rounded-full animate-spin mx-auto" /></div>;

  if (assignments.length === 0) return (
    <div className="neura-card p-12 text-center">
      <FileText className="w-12 h-12 text-[#94A3B8] mx-auto mb-4" />
      <p className="text-[#64748B] font-semibold">No assignments yet.</p>
      <button onClick={onNew} className="neura-btn bg-[#E11D48] text-white h-10 px-4 mt-4"><Plus className="w-4 h-4" /> Create First Assignment</button>
    </div>
  );

  return (
    <div className="space-y-3">
      {assignments.map(a => (
        <div key={a.id} className="neura-card overflow-hidden">
          <button className="w-full p-4 flex items-center gap-4 hover:bg-[#f8fafc] transition-colors text-left"
            onClick={() => toggleExpand(a.id)}>
            <div className="w-10 h-10 rounded-xl bg-[#E11D48]/10 border-2 border-[#E11D48] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-[#E11D48]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-[#0F172A] truncate">{a.title}</p>
              <p className="text-xs text-[#64748B]">{a.description}</p>
              <p className="text-xs text-[#94A3B8] mt-0.5">Due: {a.dueDate ? new Date(a.dueDate).toLocaleDateString() : 'No due date'}</p>
            </div>
            <div className="text-center shrink-0 mr-2">
              <p className="font-bold text-[#4F46E5]">{a.submissionCount || 0}</p>
              <p className="text-xs text-[#64748B]">submissions</p>
            </div>
            <ChevronDown className={`w-4 h-4 text-[#9CA3AF] transition-transform ${expandedId === a.id ? 'rotate-180' : ''}`} />
          </button>

          {expandedId === a.id && (
            <div className="border-t border-[#e2e8f0] px-4 pb-4 pt-3">
              <p className="text-xs font-bold text-[#64748B] mb-3 uppercase tracking-wider">Submissions</p>
              {loadingSubmissions && !submissions[a.id] ? (
                <div className="flex justify-center py-4"><div className="w-6 h-6 border-2 border-[#0D9488] border-t-transparent rounded-full animate-spin" /></div>
              ) : (submissions[a.id] || []).length === 0 ? (
                <p className="text-sm text-[#94A3B8] text-center py-3">No submissions yet.</p>
              ) : (
                <div className="space-y-2">
                  {(submissions[a.id] || []).map(sub => (
                    <div key={sub.id} className="flex items-center gap-3 p-3 rounded-xl bg-[#f8fafc] border border-[#e2e8f0]">
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm text-[#0F172A]">{sub.studentName}</p>
                        <p className="text-xs text-[#64748B]">{new Date(sub.submittedAt).toLocaleDateString()}</p>
                      </div>
                      {sub.score !== null && sub.score !== undefined ? (
                        <div className="text-center shrink-0">
                          <p className={`font-bold text-sm ${ sub.score >= 70 ? 'text-[#0D9488]' : sub.score >= 50 ? 'text-[#b8860b]' : 'text-[#E11D48]'}`}>
                            {sub.score}/100
                          </p>
                          <div className="w-16 h-1.5 rounded-full bg-[#e2e8f0] mt-1 overflow-hidden">
                            <div className="h-full rounded-full transition-all" style={{
                              width: `${sub.score}%`,
                              background: sub.score >= 70 ? '#0D9488' : sub.score >= 50 ? '#FCD34D' : '#E11D48'
                            }} />
                          </div>
                          {sub.feedback && (
                            <p className="text-[10px] text-[#64748B] mt-0.5 max-w-[80px] truncate" title={sub.feedback}>
                              💬 {sub.feedback}
                            </p>
                          )}
                        </div>
                      ) : (
                        <button
                          onClick={() => setGradingSubmission(normalizeSubmission(sub))}
                          className="text-xs font-bold px-3 py-1.5 rounded-lg bg-[#0D9488] text-[#0F172A] border border-[#059669] hover:bg-[#059669] hover:text-white transition-colors">
                          Grade
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ))}
      {gradingSubmission && (
        <GradeSubmissionModal
          submission={gradingSubmission}
          onClose={() => setGradingSubmission(null)}
          onGraded={() => {
            // Refetch submissions for the expanded assignment
            setSubmissions(prev => ({ ...prev, [expandedId]: undefined }));
            if (expandedId) {
              api.get(`/assignments/submissions/${expandedId}`)
                .then(r => setSubmissions(prev => ({ ...prev, [expandedId]: (r.data.submissions || []).map(normalizeSubmission) })))
                .catch(() => {});
            }
            loadAssignments();
          }}
        />
      )}
    </div>
  );
}

const AVATARS = {
  owl: "🦉", fox: "🦊", bunny: "🐰", bear: "🐻", cat: "🐱", dog: "🐶",
  panda: "🐼", unicorn: "🦄", dragon: "🐉", dolphin: "🐬", star: "⭐", rocket: "🚀",
};

const GRADE_COLORS = {
  class_1: "#FCD34D", class_2: "#FFD6BA", class_3: "#0D9488", class_4: "#DDD6FE",
  class_5: "#4F46E5", class_6: "#E11D48", class_7: "#FCD34D", class_8: "#0D9488",
  class_9: "#DDD6FE", class_10: "#4F46E5", class_11: "#E11D48", class_12: "#FFD6BA",
};

export default function TeacherDashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { myClasses, fetchMyClasses } = useClassStore();
  const [students, setStudents] = useState([]);
  const [classStats, setClassStats] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [atRisk, setAtRisk] = useState([]);
  const [misconceptions, setMisconceptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");
  const [ptmConnections, setPtmConnections] = useState([]);
  const [search, setSearch] = useState("");
  const [filterGrade, setFilterGrade] = useState("all");
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showCreateAssignment, setShowCreateAssignment] = useState(false);
  const [showCreateLesson, setShowCreateLesson] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatUserId, setChatUserId] = useState(null);
  const [chatUserName, setChatUserName] = useState("");
  const [showBroadcast, setShowBroadcast] = useState(false);

  useEffect(() => {
    if (user && user.role !== "teacher" && user.role !== "admin") {
      navigate("/dashboard");
    }
  }, [user, navigate]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [studentsRes, analyticsRes, lessonsRes, riskRes, misconceptionsRes, ptmRes] = await Promise.all([
          api.get("/teacher/students"),
          api.get("/teacher/class-analytics"),
          api.get("/teacher/lessons"),
          api.get("/teacher/risk-report").catch(() => ({ data: { at_risk: [] } })),
          api.get("/teacher/misconceptions").catch(() => ({ data: { misconceptions: [] } })),
          api.get("/ptm/connections").catch(() => ({ data: { connections: [] } })),
        ]);
        setStudents(studentsRes.data.students || []);
        setClassStats(analyticsRes.data.class_stats || []);
        setLessons(lessonsRes.data.lessons || []);
        setAtRisk(riskRes.data.at_risk || []);
        setMisconceptions(misconceptionsRes.data.misconceptions || []);
        setPtmConnections(ptmRes.data.connections || []);
        fetchMyClasses().catch(() => {});
      } catch {
        // silently fail — show empty state
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [fetchMyClasses]);

  const handleLogout = async () => {
    sessionStorage.clear();
    localStorage.removeItem("access_token");
    await logout();
    toast.success("You've been signed out. See you soon! 👋", { duration: 3000 });
    navigate("/", { replace: true });
  };

  const filteredStudents = students.filter((s) => {
    const matchSearch = s.name?.toLowerCase().includes(search.toLowerCase()) ||
      s.email?.toLowerCase().includes(search.toLowerCase());
    const matchGrade = filterGrade === "all" || s.grade_level === filterGrade;
    return matchSearch && matchGrade;
  });

  const assignedClasses = user?.assigned_classes || [];
  const totalStudents = students.length;
  const avgScore = students.length
    ? Math.round(students.reduce((a, s) => a + (s.avg_score || 0), 0) / students.length)
    : 0;
  const activeStudents = students.filter((s) => (s.streak || 0) > 0).length;

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9FB] flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-[#0D9488] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FB]" data-testid="teacher-dashboard">
      {/* Nav */}
      <nav className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b-2 border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0D9488] flex items-center justify-center border-2 border-[#E2E8F0]">
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-lg font-bold text-[#0F172A]" style={{ fontFamily: 'Fredoka, sans-serif' }}>NeuraLearn</span>
              <span className="ml-2 text-xs font-bold text-[#0D9488] bg-[#0D9488]/10 px-2 py-0.5 rounded-full border border-[#0D9488]">Teacher</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full border-2 border-[#E2E8F0] bg-white">
              <span className="text-lg">{AVATARS[user?.avatar] || "🦉"}</span>
              <span className="font-bold text-sm text-[#0F172A]">{user?.name?.split(" ")[0]}</span>
            </div>
            <NotificationsDropdown />
            <button onClick={handleLogout} className="p-2 rounded-xl hover:bg-[#E11D48]/10 text-[#64748B] hover:text-[#E11D48]" aria-label="Logout">
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </nav>

      <main id="main-content" className="max-w-7xl mx-auto px-6 py-8">
        {/* Welcome */}
        <div className="neura-card p-6 mb-8 bg-gradient-to-r from-[#0D9488]/10 to-[#4F46E5]/5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-[#0F172A]" style={{ fontFamily: 'Fredoka, sans-serif' }}>
                Welcome, {user?.name?.split(" ")[0]}! 👋
              </h1>
              <p className="text-[#64748B] mt-1">
                {user?.school_name && <span className="font-semibold">{user.school_name} . </span>}
                Teaching: {assignedClasses.map((c) => c.replace("_", " ")).join(", ") || "All classes"}
              </p>
            </div>
            <div className="flex gap-2 flex-wrap">
              {assignedClasses.slice(0, 4).map((cls) => (
                <span key={cls} className="px-3 py-1 rounded-full text-xs font-bold border-2 border-[#E2E8F0]"
                  style={{ backgroundColor: GRADE_COLORS[cls] || '#e2e8f0' }}>
                  {cls.replace("_", " ")}
                </span>
              ))}
              <button
                onClick={() => setShowCreateModal(true)}
                className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border-2 border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E] hover:bg-[#0D9488]/20 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Create Class
              </button>
            </div>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {[
            { icon: Users, label: "Total Students", value: totalStudents, color: "bg-[#4F46E5]/10", iconColor: "text-[#4F46E5]" },
            { icon: TrendingUp, label: "Avg Score", value: `${avgScore}%`, color: "bg-[#0D9488]/10", iconColor: "text-[#0D9488]" },
            { icon: Award, label: "Active Learners", value: activeStudents, color: "bg-[#FCD34D]/10", iconColor: "text-[#b8860b]" },
            { icon: BookOpen, label: "Lessons Available", value: lessons.length, color: "bg-[#DDD6FE]/10", iconColor: "text-[#7c3aed]" },
          ].map((stat) => (
            <div key={stat.label} className={`neura-card p-5 ${stat.color}`}>
              <stat.icon className={`w-6 h-6 ${stat.iconColor} mb-2`} />
              <p className="text-2xl font-bold text-[#0F172A]" style={{ fontFamily: 'Fredoka, sans-serif' }}>{stat.value}</p>
              <p className="text-sm font-bold text-[#64748B]">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 border-b-2 border-[#e2e8f0] overflow-x-auto">
          {[
            { id: "overview", label: "Class Overview", icon: BarChart3 },
            { id: "students", label: "Students", icon: Users },
            { id: "lessons", label: "Lessons", icon: BookOpen },
            { id: "assignments", label: "Assignments", icon: FileText },
            { id: "risk", label: `At Risk (${atRisk.length})`, icon: TrendingUp },
            { id: "misconceptions", label: "Misconceptions", icon: Award },
            { id: "parents", label: `Parent Connections${ptmConnections.filter(c => c.status === "pending").length > 0 ? ` (${ptmConnections.filter(c => c.status === "pending").length})` : ""}`, icon: Heart },
          ].map((tab) => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 font-bold text-sm border-b-2 transition-all -mb-0.5 whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-[#0D9488] text-[#0D9488]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
              data-testid={`teacher-tab-${tab.id}`}>
              <tab.icon className="w-4 h-4" /> {tab.label}
            </button>
          ))}
        </div>

        {/* Overview Tab */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            {/* My Classes with join code */}
            {myClasses.length > 0 && (
              <div className="neura-card p-6 mb-6">
                <h2 className="font-bold text-[#0F172A] mb-4" style={{ fontFamily: 'Fredoka, sans-serif' }}>My Classes</h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {myClasses.map((cls) => (
                    <div key={cls.id} className="rounded-xl border-2 border-[#E2E8F0] p-4 bg-[#f8fafc]">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-8 h-8 rounded-lg border-2 border-[#E2E8F0] flex items-center justify-center font-bold text-sm"
                          style={{ backgroundColor: GRADE_COLORS[`class_${cls.grade}`] || '#e2e8f0' }}>
                          {cls.grade || "?"}
                        </div>
                        <p className="font-bold text-[#0F172A] truncate">{cls.className || cls.name || "Unnamed Class"}</p>
                      </div>
                      <p className="text-xs text-[#64748B] mb-3">{cls.studentCount || 0} students enrolled</p>
                      {cls.classCode ? (
                        <div className="flex items-center gap-2 p-2 rounded-lg bg-[#0D9488]/10 border border-[#0D9488]">
                          <span className="text-xs font-semibold text-[#0F766E]">Join Code:</span>
                          <span className="font-black text-[#0F766E] tracking-widest text-sm flex-1">{cls.classCode}</span>
                          <button
                            onClick={() => { navigator.clipboard.writeText(cls.classCode); toast.success("Join code copied!"); }}
                            className="text-xs font-bold px-2 py-1 rounded bg-[#0D9488] text-white hover:bg-[#059669] transition-colors shrink-0"
                          >Copy</button>
                        </div>
                      ) : (
                        <p className="text-xs text-[#94A3B8] italic">No code available — try regenerating</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {classStats.length > 0 ? (
              <div className="neura-card p-6">
                <h2 className="font-bold text-[#0F172A] mb-4" style={{ fontFamily: 'Fredoka, sans-serif' }}>
                  Class Performance Overview
                </h2>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={classStats}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="grade" tickFormatter={(v) => v.replace("class_", "Cl.")} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip contentStyle={{ borderRadius: '12px', border: '2px solid #0F172A' }}
                      formatter={(val, name) => [val, name === 'student_count' ? 'Students' : name === 'avg_xp' ? 'Avg XP' : 'Avg Streak']} />
                    <Bar dataKey="student_count" name="Students" radius={[8, 8, 0, 0]}>
                      {classStats.map((entry, i) => (
                        <Cell key={i} fill={GRADE_COLORS[entry.grade] || '#4F46E5'} stroke="#0F172A" strokeWidth={2} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="neura-card p-12 text-center">
                <Users className="w-12 h-12 text-[#94A3B8] mx-auto mb-4" />
                <p className="text-[#64748B] font-semibold">No students enrolled in your classes yet.</p>
                <p className="text-sm text-[#94A3B8] mt-1">Students will appear here once they sign up with matching class levels.</p>
              </div>
            )}

            {/* Class breakdown cards */}
            {classStats.length > 0 && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {classStats.map((cls) => (
                  <div key={cls.grade} className="neura-card p-5">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-xl border-2 border-[#E2E8F0] flex items-center justify-center font-bold text-sm"
                        style={{ backgroundColor: GRADE_COLORS[cls.grade] || '#e2e8f0' }}>
                        {cls.grade.replace("class_", "")}
                      </div>
                      <div>
                        <p className="font-bold text-[#0F172A]">{cls.grade.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())}</p>
                        <p className="text-xs text-[#64748B]">{cls.student_count} students</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-center">
                      <div className="bg-[#f8fafc] rounded-lg p-2">
                        <p className="text-lg font-bold text-[#4F46E5]">{cls.avg_xp || 0}</p>
                        <p className="text-xs text-[#64748B]">Avg XP</p>
                      </div>
                      <div className="bg-[#f8fafc] rounded-lg p-2">
                        <p className="text-lg font-bold text-[#E11D48]">{cls.avg_streak || 0}</p>
                        <p className="text-xs text-[#64748B]">Avg Streak</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Broadcast panel */}
            {myClasses.length > 0 ? (
              <div className="mt-6">
                <BroadcastMessage
                  classId={myClasses[0]?.id}
                  onSent={() => {}}
                />
              </div>
            ) : (
              <div className="neura-card p-4 mt-6 text-center">
                <p className="text-sm text-[#64748B]">Create a class to enable broadcast messaging to students.</p>
              </div>
            )}

            {/* Live Classroom Heatmap */}
            <ClassroomHeatmap />
          </div>
        )}

        {/* Students Tab */}
        {activeTab === "students" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 mb-2">
              <select value={filterGrade} onChange={(e) => setFilterGrade(e.target.value)}
                className="h-11 px-4 border-2 border-[#E2E8F0] rounded-xl font-semibold text-sm bg-white">
                <option value="all">All Classes</option>
                {assignedClasses.map((c) => (
                  <option key={c} value={c}>{c.replace("_", " ").replace(/\b\w/g, (ch) => ch.toUpperCase())}</option>
                ))}
              </select>
            </div>
            <StudentRosterTable
              students={filteredStudents}
              classId={myClasses[0]?.id}
              onRemove={async (studentId, classId) => {
                if (!classId) { toast.error("No class selected."); return; }
                try {
                  await api.delete(`/enroll/remove/${studentId}`, { data: { classId } });
                  setStudents((prev) => prev.filter((s) => s.id !== studentId));
                  toast.success("Student removed from class.");
                } catch {
                  toast.error("Failed to remove student.");
                }
              }}
              onMessage={(id, name) => { setChatUserId(id); setChatUserName(name); setShowChat(true); }}
            />
          </div>
        )}

        {/* Lessons Tab */}
        {activeTab === "lessons" && (
          <div className="space-y-4">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-lg text-[#0F172A]" style={{ fontFamily: 'Fredoka, sans-serif' }}>
                Manage Lessons
              </h3>
              <button
                onClick={() => setShowCreateAssignment(true)}
                className="neura-btn bg-[#E11D48] text-white h-10 px-4"
                data-testid="create-assignment-btn"
              >
                <Plus className="w-4 h-4" /> Create Assignment
              </button>
              <button
                onClick={() => setShowCreateLesson(true)}
                className="neura-btn bg-[#4F46E5] text-white h-10 px-4"
                data-testid="create-lesson-btn"
              >
                <Plus className="w-4 h-4" /> Create Lesson
              </button>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {lessons.length === 0 ? (
                <div className="col-span-3 neura-card p-12 text-center">
                  <BookOpen className="w-12 h-12 text-[#94A3B8] mx-auto mb-4" />
                  <p className="text-[#64748B] font-semibold">No lessons for your assigned classes yet.</p>
                </div>
              ) : lessons.map((lesson) => (
              <div key={lesson.id} className="neura-card p-5">
                <div className="flex items-start justify-between mb-3">
                  <Badge className={`border-2 border-[#E2E8F0] text-xs ${
                    lesson.subject === 'mathematics' ? 'bg-[#FCD34D] text-[#0F172A]' : 'bg-[#0D9488]/30 text-[#0F172A]'
                  }`}>
                    {lesson.subject === 'mathematics' ? 'Math' : 'Science'}
                  </Badge>
                  <span className="text-xs font-bold text-[#64748B]">{lesson.grade?.replace("_", " ")}</span>
                </div>
                <h3 className="font-bold text-[#0F172A] mb-1" style={{ fontFamily: 'Fredoka, sans-serif' }}>{lesson.title}</h3>
                <p className="text-xs text-[#64748B] line-clamp-2">{lesson.introduction}</p>
                <div className="mt-3 flex items-center gap-2 text-xs text-[#64748B]">
                  <Clock className="w-3 h-3" />
                  <span>{lesson.quiz?.length || 0} quiz questions</span>
                  <span className="ml-auto font-bold text-[#4F46E5]">Difficulty: {lesson.difficulty}/10</span>
                </div>
              </div>
            ))}
          </div>
          </div>
        )}

        {/* At Risk Tab */}
        {activeTab === "risk" && (
          <div className="space-y-4">
            {atRisk.length === 0 ? (
              <div className="neura-card p-12 text-center">
                <TrendingUp className="w-12 h-12 text-[#0D9488] mx-auto mb-4" />
                <p className="text-[#0D9488] font-bold text-lg">All students are on track!</p>
                <p className="text-sm text-[#64748B] mt-1">No students flagged as at-risk right now.</p>
              </div>
            ) : (
              <>
                <p className="text-sm text-[#64748B] font-semibold">{atRisk.length} student(s) need attention</p>
                {atRisk.map((s) => (
                  <div key={s.id} className={`neura-card p-4 flex items-center gap-4 border-l-4 ${
                    s.risk_level === 'high' ? 'border-l-[#E11D48]' : 'border-l-[#FCD34D]'
                  }`} data-testid={`risk-row-${s.id}`}>
                    <div className="w-12 h-12 rounded-full bg-[#f1f5f9] border-2 border-[#E2E8F0] flex items-center justify-center text-2xl shrink-0">
                      {AVATARS[s.avatar] || "🦉"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-[#0F172A] truncate">{s.name}</p>
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${
                          s.risk_level === 'high'
                            ? 'bg-[#E11D48]/10 text-[#E11D48] border-[#E11D48]'
                            : 'bg-[#FCD34D]/20 text-[#b8860b] border-[#FCD34D]'
                        }`}>
                          {s.risk_level === 'high' ? '⚠️ High Risk' : '⚡ Medium Risk'}
                        </span>
                      </div>
                      <p className="text-xs text-[#64748B]">{s.grade_level?.replace("_", " ")}</p>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {s.risk_reasons.map((r, i) => (
                          <span key={i} className="text-xs bg-[#f1f5f9] text-[#334155] px-2 py-0.5 rounded-full">{r}</span>
                        ))}
                      </div>
                    </div>
                    <div className="hidden sm:flex items-center gap-4 text-center shrink-0">
                      <div>
                        <p className="font-bold text-[#E11D48]">{s.avg_score}%</p>
                        <p className="text-xs text-[#64748B]">Avg Score</p>
                      </div>
                      <div>
                        <p className="font-bold text-[#64748B]">{s.days_inactive === 999 ? '-' : `${s.days_inactive}d`}</p>
                        <p className="text-xs text-[#64748B]">Inactive</p>
                      </div>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        )}

        {/* Assignments Tab */}
        {activeTab === "assignments" && (
          <div className="space-y-4">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-lg text-[#0F172A]" style={{ fontFamily: 'Fredoka, sans-serif' }}>
                Your Assignments
              </h3>
              <button
                onClick={() => setShowCreateAssignment(true)}
                className="neura-btn bg-[#E11D48] text-white h-10 px-4"
                data-testid="create-assignment-btn-2"
              >
                <Plus className="w-4 h-4" /> New Assignment
              </button>
            </div>
            {myClasses.length === 0 ? (
              <div className="neura-card p-12 text-center">
                <BookOpen className="w-12 h-12 text-[#94A3B8] mx-auto mb-4" />
                <p className="text-[#64748B] font-semibold">Create a class first to add assignments.</p>
              </div>
            ) : (
              <AssignmentsTabContent classId={myClasses[0]?.id} onNew={() => setShowCreateAssignment(true)} />
            )}
          </div>
        )}

        {/* Misconceptions Tab */}
        {activeTab === "misconceptions" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-[#64748B] font-semibold">
                {misconceptions.length === 0 ? "No misconceptions found." : `Top ${misconceptions.length} problem areas`}
              </p>
              <button onClick={() => setShowHeatmap(true)} className="neura-btn bg-[#E11D48] text-white text-xs h-9 px-4">
                📊 Live Heatmap
              </button>
            </div>
            {misconceptions.length === 0 ? (
              <div className="neura-card p-12 text-center">
                <Award className="w-12 h-12 text-[#0D9488] mx-auto mb-4" />
                <p className="text-[#0D9488] font-bold text-lg">No common misconceptions found!</p>
                <p className="text-sm text-[#64748B] mt-1">Students are performing well across all lessons.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {misconceptions.map((item, i) => (
                  <div key={item.lesson_id} className="neura-card p-4 flex items-center gap-4" data-testid={`misconception-row-${item.lesson_id}`}>
                    <div className="w-10 h-10 rounded-xl bg-[#E11D48]/10 border-2 border-[#E11D48] flex items-center justify-center font-bold text-[#E11D48] shrink-0">
                      #{i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-[#0F172A] truncate">{item.title || item.lesson_id}</p>
                      <p className="text-xs text-[#64748B]">{item.subject}</p>
                    </div>
                    <div className="text-center shrink-0">
                      <p className="text-xl font-bold text-[#E11D48]" style={{ fontFamily: "Fredoka, sans-serif" }}>{item.error_count}</p>
                      <p className="text-xs text-[#64748B]">errors</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Parent Connections Tab ── */}
        {activeTab === "parents" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-[#64748B] font-semibold">
                {ptmConnections.length === 0
                  ? "No parent connection requests yet."
                  : `${ptmConnections.length} connection${ptmConnections.length !== 1 ? "s" : ""} · ${ptmConnections.filter(c => c.status === "pending").length} pending`}
              </p>
            </div>

            {ptmConnections.length === 0 ? (
              <div className="neura-card p-12 text-center">
                <Heart className="w-12 h-12 text-[#E11D48]/30 mx-auto mb-4" />
                <p className="text-[#64748B] font-bold text-lg">No parent connections yet</p>
                <p className="text-sm text-[#94A3B8] mt-1">
                  When parents send connection requests, they will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {ptmConnections.map((conn) => (
                  <div key={conn.id} className="neura-card p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                    {/* Parent + Student info */}
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] border-2 border-[#C7D2FE] flex items-center justify-center font-bold text-[#4F46E5] text-lg shrink-0">
                        {conn.parentName?.[0]?.toUpperCase() || "P"}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-[#0F172A] truncate">{conn.parentName || "Parent"}</p>
                        <p className="text-xs text-[#64748B]">
                          Parent of <span className="font-semibold text-[#334155]">{conn.studentName || "Student"}</span>
                        </p>
                        {conn.parentEmail && (
                          <p className="text-xs text-[#94A3B8] mt-0.5">{conn.parentEmail}</p>
                        )}
                        {/* Scheduled meetings */}
                        {conn.meetings?.length > 0 && (
                          <p className="text-xs text-[#7C3AED] mt-1 flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {conn.meetings.length} meeting{conn.meetings.length !== 1 ? "s" : ""} scheduled
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Status + Actions */}
                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                      {/* Status badge */}
                      <span className={`text-xs font-bold px-3 py-1 rounded-full border ${
                        conn.status === "approved"
                          ? "bg-[#CCFBF1] text-[#0F766E] border-[#0D9488]"
                          : conn.status === "rejected"
                          ? "bg-[#FFE4E6] text-[#9F1239] border-[#E11D48]"
                          : "bg-[#FEF3C7] text-[#92400E] border-[#D97706]"
                      }`}>
                        {conn.status === "approved" ? "✅ Connected"
                          : conn.status === "rejected" ? "❌ Declined"
                          : "⏳ Pending"}
                      </span>

                      {/* Approve / Reject — only for pending */}
                      {conn.status === "pending" && (
                        <>
                          <button
                            onClick={async () => {
                              try {
                                await api.put(`/ptm/approve/${conn.parentId}`, { studentId: conn.studentId, approve: true });
                                setPtmConnections(prev => prev.map(c => c.id === conn.id ? { ...c, status: "approved" } : c));
                                toast.success("Parent connection approved.");
                              } catch { toast.error("Failed to approve."); }
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#CCFBF1] text-[#0F766E] border-2 border-[#0D9488] hover:bg-[#0D9488] hover:text-white transition-colors"
                          >
                            <CheckCircle className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            onClick={async () => {
                              try {
                                await api.put(`/ptm/approve/${conn.parentId}`, { studentId: conn.studentId, approve: false });
                                setPtmConnections(prev => prev.map(c => c.id === conn.id ? { ...c, status: "rejected" } : c));
                                toast("Connection declined.");
                              } catch { toast.error("Failed to decline."); }
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#FFE4E6] text-[#9F1239] border-2 border-[#E11D48] hover:bg-[#E11D48] hover:text-white transition-colors"
                          >
                            <X className="w-3.5 h-3.5" /> Decline
                          </button>
                        </>
                      )}

                      {/* Message parent — only when approved */}
                      {conn.status === "approved" && conn.parentId && (
                        <button
                          onClick={() => { setChatUserId(conn.parentId); setChatUserName(conn.parentName || "Parent"); setShowChat(true); }}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#EEF2FF] text-[#4F46E5] border-2 border-[#C7D2FE] hover:bg-[#4F46E5] hover:text-white transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> Message
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
      {showHeatmap && <MisconceptionHeatmap onClose={() => setShowHeatmap(false)} />}
      {showCreateModal && (
        <CreateClassModal
          onClose={() => setShowCreateModal(false)}
          onCreated={(cls) => { setShowCreateModal(false); fetchMyClasses(); }}
        />
      )}
      {showCreateAssignment && (
        myClasses.length > 0 ? (
          <CreateAssignmentModal
            classId={myClasses[0].id}
            onClose={() => setShowCreateAssignment(false)}
            onCreated={() => { setShowCreateAssignment(false); }}
          />
        ) : (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setShowCreateAssignment(false)}>
            <div className="neura-card p-8 bg-white max-w-sm mx-4 text-center" onClick={e => e.stopPropagation()}>
              <p className="font-bold text-[#0F172A] mb-4">Please create a class first before adding assignments.</p>
              <button onClick={() => { setShowCreateAssignment(false); setShowCreateModal(true); }} className="neura-btn bg-[#0D9488] text-white h-11 px-6">Create Class</button>
            </div>
          </div>
        )
      )}
      {showCreateLesson && (
        <CreateLessonModal
          onClose={() => setShowCreateLesson(false)}
          onCreated={() => { setShowCreateLesson(false); }}
        />
      )}
      {showChat && chatUserId && (
        <MessageChat
          toUserId={chatUserId}
          toUserName={chatUserName}
          onClose={() => { setShowChat(false); setChatUserId(null); setChatUserName(""); }}
        />
      )}
    </div>
  );
}
