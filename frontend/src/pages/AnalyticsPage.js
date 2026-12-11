import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "@/lib/api";
import { ArrowLeft, BarChart3, Clock, Brain, Target, TrendingUp, Sparkles, Activity, Download, FileText } from "lucide-react";
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from "recharts";
import { useAuth } from "@/lib/auth-context";
import ReportCard from "@/components/ReportCard";

const COLORS_CHART = ["#4F46E5", "#FCD34D", "#E11D48", "#0D9488", "#DDD6FE", "#FFD6BA"];

export default function AnalyticsPage() {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showReportCard, setShowReportCard] = useState(false);
  
  const profile = user?.learning_profile || {};

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const { data } = await api.get("/analytics");
        setAnalytics(data);
      } catch {} finally { setLoading(false); }
    };
    fetchAnalytics();
  }, []);

  const sessions = analytics?.sessions || [];
  const masteryData = analytics?.mastery || [];

  // Learning DNA data for Radar Chart
  const dnaData = [
    { subject: 'Reading Speed', A: (profile.reading_speed_wpm / 300) * 100, fullMark: 100 },
    { subject: 'Accuracy', A: profile.avg_quiz_accuracy || 0, fullMark: 100 },
    { subject: 'Persistence', A: (profile.persistence_score || 0.5) * 100, fullMark: 100 },
    { subject: 'Autonomy', A: (1 - (profile.hint_usage_rate || 0)) * 100, fullMark: 100 },
    { subject: 'Completion', A: (profile.completion_rate || 0) * 100, fullMark: 100 },
  ];

  // Prepare chart data
  const sessionsByDay = {};
  sessions.forEach((s) => {
    const day = s.completed_at?.slice(0, 10) || "unknown";
    if (!sessionsByDay[day]) sessionsByDay[day] = { date: day, duration: 0, count: 0 };
    sessionsByDay[day].duration += (s.time_spent_seconds || 0) / 60;
    sessionsByDay[day].count += 1;
  });
  const dailyData = Object.values(sessionsByDay).slice(-7);

  const masteryChartData = masteryData.map((m) => ({
    concept: m.concept_id?.replace("math_", "").replace("sci_", "") || "unknown",
    score: m.score || 0,
  }));

  const scoreDistribution = [
    { name: "Excellent (80-100%)", value: masteryData.filter((m) => m.score >= 80).length || 0 },
    { name: "Good (60-79%)", value: masteryData.filter((m) => m.score >= 60 && m.score < 80).length || 0 },
    { name: "Needs Work (<60%)", value: masteryData.filter((m) => m.score < 60).length || 0 },
  ].filter((d) => d.value > 0);

  // Learning DNA Timeline — accuracy + complexity over last 10 sessions
  const dnaTimeline = sessions.slice(-10).map((s, i) => ({
    session: i + 1,
    accuracy: s.score || 0,
    date: s.completed_at?.slice(5, 10) || "",
  }));

  const totalMinutes = Math.round((analytics?.total_time_seconds || 0) / 60);
  const avgSessionScore = sessions.length
    ? Math.round(sessions.reduce((a, s) => a + (s.score || 0), 0) / sessions.length)
    : 0;

  return (
    <div className="min-h-screen bg-[#F8F9FB]" data-testid="analytics-page">
      <nav className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b-2 border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-2 text-[#334155] hover:text-[#0F172A]" data-testid="analytics-back-link">
            <ArrowLeft className="w-5 h-5" /> Dashboard
          </Link>
          <h1 className="text-lg font-bold text-[#0F172A]" style={{ fontFamily: 'Fredoka, sans-serif' }}>
            <BarChart3 className="w-5 h-5 inline mr-1" /> Analytics
          </h1>
          <div className="w-24" />
        </div>
      </nav>

      <main id="main-content" className="max-w-7xl mx-auto px-6 py-8">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="w-12 h-12 border-4 border-[#4F46E5] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            {/* Export buttons */}
            <div className="flex justify-end gap-2 mb-4">
              <button
                onClick={() => setShowReportCard(true)}
                className="inline-flex items-center gap-2 px-4 h-9 text-sm font-bold rounded-xl border-2 border-[#E2E8F0] bg-[#FCD34D] hover:bg-[#f5c800] text-[#0F172A]"
                data-testid="report-card-btn"
              >
                <FileText className="w-4 h-4" /> Report Card
              </button>
              <button
                onClick={() => {
                  document.title = `NeuraLearn Analytics — ${user?.name || 'Student'}`;
                  window.print();
                  setTimeout(() => { document.title = 'NeuraLearn - Adaptive Learning'; }, 1000);
                }}
                className="inline-flex items-center gap-2 px-4 h-9 text-sm font-bold rounded-xl border-2 border-[#E2E8F0] bg-white hover:bg-[#f1f5f9] text-[#0F172A]"
                data-testid="analytics-export-btn"
              >
                <Download className="w-4 h-4" /> Export PDF
              </button>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8" data-testid="analytics-summary">
              <div className="neura-card p-5 bg-[#4F46E5]/10">
                <Brain className="w-6 h-6 text-[#4F46E5] mb-2" />
                <p className="text-2xl font-bold text-[#0F172A]" style={{ fontFamily: 'Fredoka, sans-serif' }} data-testid="concepts-mastered">{analytics?.concepts_mastered || 0}</p>
                <p className="text-sm font-bold text-[#64748B]">Concepts Mastered</p>
              </div>
              <div className="neura-card p-5 bg-[#FCD34D]/10">
                <Clock className="w-6 h-6 text-[#FCD34D] mb-2" />
                <p className="text-2xl font-bold text-[#0F172A]" style={{ fontFamily: 'Fredoka, sans-serif' }} data-testid="total-time">{totalMinutes} min</p>
                <p className="text-sm font-bold text-[#64748B]">Total Learning</p>
              </div>
              <div className="neura-card p-5 bg-[#0D9488]/10">
                <Target className="w-6 h-6 text-[#0D9488] mb-2" />
                <p className="text-2xl font-bold text-[#0F172A]" style={{ fontFamily: 'Fredoka, sans-serif' }} data-testid="total-sessions">{analytics?.total_sessions || 0}</p>
                <p className="text-sm font-bold text-[#64748B]">Total Sessions</p>
              </div>
              <div className="neura-card p-5 bg-[#DDD6FE]/10">
                <TrendingUp className="w-6 h-6 text-[#DDD6FE] mb-2" />
                <p className="text-2xl font-bold text-[#0F172A]" style={{ fontFamily: 'Fredoka, sans-serif' }}>{avgSessionScore}%</p>
                <p className="text-sm font-bold text-[#64748B]">Avg Score</p>
              </div>
            </div>

            {/* Charts */}
            <div className="grid lg:grid-cols-2 gap-6">
              {/* Learning DNA Radar */}
              <div className="neura-card p-6 bg-gradient-to-br from-[#4F46E5]/5 to-white" data-testid="chart-dna">
                <div className="flex items-center gap-2 mb-4">
                  <Activity className="w-5 h-5 text-[#4F46E5]" />
                  <h3 className="font-bold text-[#0F172A]" style={{ fontFamily: 'Fredoka, sans-serif' }}>Learning DNA (Adaptive Profile)</h3>
                </div>
                <ResponsiveContainer width="100%" height={300}>
                  <RadarChart cx="50%" cy="50%" outerRadius="80%" data={dnaData}>
                    <PolarGrid stroke="#e2e8f0" />
                    <PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fontWeight: 700, fill: '#334155' }} />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                    <Radar name="Student" dataKey="A" stroke="#4F46E5" fill="#4F46E5" fillOpacity={0.6} />
                  </RadarChart>
                </ResponsiveContainer>
                <div className="mt-4 p-4 bg-white rounded-xl border-2 border-dashed border-[#4F46E5]/30">
                  <p className="text-xs text-[#64748B] italic">
                    {`"This chart shows how NeuraLearn is adapting to your unique strengths. Your ${dnaData.sort((a,b)=>b.A-a.A)[0]?.subject || 'Accuracy'} is your superpower today!"`}
                  </p>
                </div>
              </div>

              {/* Daily Sessions */}
              <div className="neura-card p-6" data-testid="chart-daily-sessions">
                <h3 className="font-bold text-[#0F172A] mb-4" style={{ fontFamily: 'Fredoka, sans-serif' }}>Daily Learning Time (min)</h3>
                {dailyData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={250}>
                    <LineChart data={dailyData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip contentStyle={{ borderRadius: '12px', border: '2px solid #0F172A' }} />
                      <Line type="monotone" dataKey="duration" stroke="#4F46E5" strokeWidth={3} dot={{ r: 5, fill: '#4F46E5' }} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[250px] flex items-center justify-center text-[#64748B]">Complete lessons to see data</div>
                )}
              </div>

              {/* Mastery Scores */}
              <div className="neura-card p-6" data-testid="chart-mastery">
                <h3 className="font-bold text-[#0F172A] mb-4" style={{ fontFamily: 'Fredoka, sans-serif' }}>Concept Mastery Scores</h3>
                {masteryChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={masteryChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="concept" tick={{ fontSize: 10, fill: '#64748B' }} angle={-30} textAnchor="end" height={60} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip contentStyle={{ borderRadius: '12px', border: '2px solid #0F172A' }} />
                      <Bar dataKey="score" radius={[8, 8, 0, 0]}>
                        {masteryChartData.map((entry, i) => (
                          <Cell key={i} fill={entry.score >= 70 ? '#0D9488' : entry.score >= 40 ? '#FCD34D' : '#E11D48'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[250px] flex items-center justify-center text-[#64748B]">Complete quizzes to see mastery</div>
                )}
              </div>

              {/* Score Distribution */}
              <div className="neura-card p-6" data-testid="chart-distribution">
                <h3 className="font-bold text-[#0F172A] mb-4" style={{ fontFamily: 'Fredoka, sans-serif' }}>Score Distribution</h3>
                {scoreDistribution.length > 0 ? (
                  <ResponsiveContainer width="100%" height={250}>
                    <PieChart>
                      <Pie data={scoreDistribution} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                        {scoreDistribution.map((_, i) => (
                          <Cell key={i} fill={COLORS_CHART[i]} stroke="#0F172A" strokeWidth={2} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: '12px', border: '2px solid #0F172A' }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[250px] flex items-center justify-center text-[#64748B]">No score data yet</div>
                )}
              </div>

              {/* Sessions per Day */}
              <div className="neura-card p-6" data-testid="chart-session-count">
                <h3 className="font-bold text-[#0F172A] mb-4" style={{ fontFamily: 'Fredoka, sans-serif' }}>Sessions per Day</h3>
                {dailyData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={dailyData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip contentStyle={{ borderRadius: '12px', border: '2px solid #0F172A' }} />
                      <Bar dataKey="count" fill="#DDD6FE" radius={[8, 8, 0, 0]} stroke="#0F172A" strokeWidth={2} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[250px] flex items-center justify-center text-[#64748B]">No session data yet</div>
                )}
              </div>

              {/* DNA Timeline sparkline */}
              <div className="neura-card p-6 lg:col-span-2" data-testid="chart-dna-timeline">
                <div className="flex items-center gap-2 mb-4">
                  <Sparkles className="w-5 h-5 text-[#DDD6FE]" />
                  <h3 className="font-bold text-[#0F172A]" style={{ fontFamily: 'Fredoka, sans-serif' }}>Learning Twin Evolution — Score over Last 10 Sessions</h3>
                </div>
                {dnaTimeline.length > 1 ? (
                  <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={dnaTimeline}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#64748B' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip contentStyle={{ borderRadius: '12px', border: '2px solid #0F172A' }}
                        formatter={(v) => [`${v}%`, 'Quiz Score']} />
                      <Line type="monotone" dataKey="accuracy" stroke="#DDD6FE" strokeWidth={3}
                        dot={{ r: 5, fill: '#DDD6FE', stroke: '#0F172A', strokeWidth: 2 }}
                        activeDot={{ r: 7 }} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[200px] flex items-center justify-center text-[#64748B]">Complete more lessons to see your evolution</div>
                )}
                {dnaTimeline.length > 1 && (() => {
                  const first = dnaTimeline[0].accuracy;
                  const last = dnaTimeline[dnaTimeline.length - 1].accuracy;
                  const diff = last - first;
                  return (
                    <p className="text-xs text-center mt-2 font-semibold" style={{ color: diff >= 0 ? '#0D9488' : '#E11D48' }}>
                      {diff >= 0 ? `↗️ +${diff}% improvement` : `↘️ ${diff}% — keep practising!`} over last {dnaTimeline.length} sessions
                    </p>
                  );
                })()}
              </div>
            </div>
          </>
        )}
      </main>
      {showReportCard && <ReportCard analytics={analytics} onClose={() => setShowReportCard(false)} />}
    </div>
  );
}
