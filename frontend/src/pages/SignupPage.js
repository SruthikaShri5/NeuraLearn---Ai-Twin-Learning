import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams, Navigate } from "react-router-dom";
import { useAuth, formatApiError } from "@/lib/auth-context";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Brain, Mail, Lock, User, Eye, EyeOff, ArrowRight, ArrowLeft, Check,
  BookOpen, GraduationCap, Users, School, Layers, ChevronDown } from "lucide-react";

// ── Native select wrapper — no Radix, no ResizeObserver errors ──────────────
function NativeSelect({ id, value, onChange, options, testId, placeholder }) {
  return (
    <div className="relative">
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        data-testid={testId}
        className="w-full h-12 pl-4 pr-10 border-2 border-[#1E293B] rounded-xl bg-white text-[#0F172A] font-semibold text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 cursor-pointer"
      >
        {placeholder && <option value="" disabled>{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B] pointer-events-none" aria-hidden="true" />
    </div>
  );
}

const AVATARS = [
  { id: "owl", emoji: "🦉", name: "Wise Owl" }, { id: "fox", emoji: "🦊", name: "Clever Fox" },
  { id: "bunny", emoji: "🐰", name: "Happy Bunny" }, { id: "bear", emoji: "🐻", name: "Brave Bear" },
  { id: "cat", emoji: "🐱", name: "Curious Cat" }, { id: "dog", emoji: "🐶", name: "Loyal Pup" },
  { id: "panda", emoji: "🐼", name: "Chill Panda" }, { id: "unicorn", emoji: "🦄", name: "Magic Unicorn" },
  { id: "dragon", emoji: "🐉", name: "Mighty Dragon" }, { id: "dolphin", emoji: "🐬", name: "Smart Dolphin" },
  { id: "star", emoji: "⭐", name: "Bright Star" }, { id: "rocket", emoji: "🚀", name: "Rocket Explorer" },
];

const DISABILITY_TYPES = [
  { value: "dyslexia", label: "Dyslexia" },
  { value: "visual", label: "Visual" }, { value: "hearing", label: "Hearing" },
  { value: "motor", label: "Motor" }, { value: "cognitive", label: "Cognitive" },
  { value: "speech", label: "Speech" }, { value: "multiple", label: "Multiple" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
];

const SUBJECTS = [
  { value: "mathematics", label: "Mathematics" }, { value: "science", label: "Science" },
  { value: "english", label: "English" }, { value: "social_studies", label: "Social Studies" },
  { value: "general", label: "General / All Subjects" },
];

const GRADES = [
  { value: "class_1", label: "Class 1" }, { value: "class_2", label: "Class 2" },
  { value: "class_3", label: "Class 3" }, { value: "class_4", label: "Class 4" },
  { value: "class_5", label: "Class 5" }, { value: "class_6", label: "Class 6" },
  { value: "class_7", label: "Class 7" }, { value: "class_8", label: "Class 8" },
  { value: "class_9", label: "Class 9" }, { value: "class_10", label: "Class 10" },
  { value: "class_11", label: "Class 11" }, { value: "class_12", label: "Class 12" },
];

const ROLE_CONFIG = {
  student: {
    icon: BookOpen, color: "bg-[#4F46E5]", label: "Student",
    desc: "I want to learn and grow",
    steps: ["Account", "Profile", "Avatar"],
  },
  teacher: {
    icon: GraduationCap, color: "bg-[#0D9488]", label: "Teacher",
    desc: "I teach and guide students",
    steps: ["Account", "School Info", "Classes"],
  },
  parent: {
    icon: Users, color: "bg-[#D97706]", label: "Parent",
    desc: "I monitor my child's learning",
    steps: ["Account", "Children Info"],
  },
};

export default function SignupPage() {
  const { register, user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [role, setRole] = useState(searchParams.get("role") || "student");
  const [step, setStep] = useState(0); // 0 = role select, 1+ = role steps
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [selectedClasses, setSelectedClasses] = useState([]);
  const [selectedChildGrades, setSelectedChildGrades] = useState([]);
  const [form, setForm] = useState({
    name: "", email: "", password: "",
    disability_type: "prefer_not_to_say",
    grade_level: "class_1",
    learning_style: "visual",
    avatar: "owl",
    school_name: "",
    subject_specialization: "general",
  });

  useEffect(() => {
    const r = searchParams.get("role");
    if (r && ROLE_CONFIG[r]) { setRole(r); setStep(1); }
  }, [searchParams]);

  if (user) {
    const dest = user.role === "teacher" ? "/teacher-dashboard" : user.role === "parent" ? "/parent-dashboard" : "/dashboard";
    return <Navigate to={dest} replace />;
  }

  const updateForm = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const toggleClass = (cls) => {
    setSelectedClasses((prev) =>
      prev.includes(cls) ? prev.filter((c) => c !== cls) : [...prev, cls]
    );
  };

  const toggleChildGrade = (grade) => {
    setSelectedChildGrades((prev) =>
      prev.includes(grade) ? prev.filter((g) => g !== grade) : [...prev, grade]
    );
  };

  const handleSubmit = async () => {
    setError("");
    if (!form.name.trim()) return setError("Please enter your name");
    if (!form.email.trim()) return setError("Please enter your email");
    if (form.password.length < 8) return setError("Password must be at least 8 characters");
    if (!/[A-Z]/.test(form.password)) return setError("Password must contain an uppercase letter");
    if (!/\d/.test(form.password)) return setError("Password must contain a digit");
    if (role === "teacher" && selectedClasses.length === 0) return setError("Please select at least one class");
    if (role === "parent" && selectedChildGrades.length === 0) return setError("Please select your child's grade");

    setLoading(true);
    try {
      const payload = {
        ...form,
        role,
        assigned_classes: role === "teacher" ? selectedClasses : undefined,
        children_grades: role === "parent" ? selectedChildGrades : undefined,
      };
      await register(payload);
      if (role === "teacher") navigate("/teacher-dashboard");
      else if (role === "parent") navigate("/parent-dashboard");
      else navigate("/onboarding");
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail) || err.message);
    } finally {
      setLoading(false);
    }
  };

  const cfg = ROLE_CONFIG[role];
  const totalSteps = cfg.steps.length;

  if (step === 0) {
    return (
      <div className="min-h-screen overflow-y-auto flex items-center justify-center px-6 py-6" style={{ background: "linear-gradient(135deg, #FDFAF5 0%, #F8F9FB 55%, #CCFBF1 100%)", color: "#0F172A" }} data-testid="signup-page">
        <main id="main-content" className="w-full max-w-lg">
          <Link to="/" className="flex flex-col items-center gap-0.5 mb-4 justify-center">
            <div className="flex items-center gap-2">
              <Brain className="w-7 h-7 text-[#4F46E5]" strokeWidth={2.5} aria-hidden="true" />
              <span className="text-xl font-bold text-[#0F172A]" style={{ fontFamily: 'Fredoka, sans-serif' }}>NeuraLearn</span>
            </div>
            <p className="text-[10px] font-black text-[#4F46E5] uppercase tracking-[0.2em]">An app that learns how you learn</p>
          </Link>
          <div className="neura-card p-5">
            <h1 className="text-xl font-bold text-[#0F172A] text-center mb-1" style={{ fontFamily: 'Fredoka, sans-serif' }}>Who are you?</h1>
            <p className="text-[#64748B] text-center text-sm mb-4">Choose your role to get started</p>
            <div className="space-y-3">
              {Object.entries(ROLE_CONFIG).map(([id, cfg]) => (
                <button key={id} onClick={() => { setRole(id); setStep(1); }}
                  className={`w-full p-3 rounded-2xl border-2 flex items-center gap-3 transition-all hover:shadow-[4px_4px_0px_#1E293B] ${
                    role === id ? 'border-[#1E293B] shadow-[4px_4px_0px_#1E293B]' : 'border-[#E2E8F0]'
                  }`} data-testid={`role-select-${id}`}>
                  <div className={`w-10 h-10 rounded-xl ${cfg.color} flex items-center justify-center border-2 border-[#1E293B] shrink-0`}>
                    <cfg.icon className="w-5 h-5 text-white" aria-hidden="true" />
                  </div>
                  <div className="text-left">
                    <p className="font-bold text-[#0F172A]" style={{ fontFamily: 'Fredoka, sans-serif' }}>{cfg.label}</p>
                    <p className="text-xs text-[#64748B]">{cfg.desc}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#64748B] ml-auto" aria-hidden="true" />
                </button>
              ))}
            </div>
            <p className="text-center text-sm text-[#334155] mt-4">
              Already have an account?{" "}
              <Link to="/login" className="text-[#4F46E5] font-bold hover:underline">Sign In</Link>
            </p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-y-auto flex items-start justify-center px-6 py-8" style={{ background: "linear-gradient(135deg, #FDFAF5 0%, #F8F9FB 55%, #CCFBF1 100%)", color: "#0F172A" }} data-testid="signup-page">
      <main id="main-content" className="w-full max-w-lg">
        <Link to="/" className="flex items-center gap-2 mb-4 justify-center">
          <Brain className="w-7 h-7 text-[#4F46E5]" strokeWidth={2.5} aria-hidden="true" />
          <span className="text-xl font-bold text-[#0F172A]" style={{ fontFamily: 'Fredoka, sans-serif' }}>NeuraLearn</span>
        </Link>

        <div className="neura-card p-6" data-testid="signup-card">
          {/* Role badge */}
          <div className="flex items-center justify-center gap-2 mb-4">
            <div className={`px-4 py-1.5 rounded-full ${cfg.color} text-white text-sm font-bold flex items-center gap-1.5 border-2 border-[#1E293B]`}>
              <cfg.icon className="w-4 h-4" aria-hidden="true" /> {cfg.label}
            </div>
          </div>

          {/* Step indicator */}
          <div className="flex items-center justify-center gap-2 mb-3">
            {cfg.steps.map((s, i) => (
              <div key={s} className="flex items-center gap-2">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all ${
                  i + 1 < step ? 'bg-[#0D9488] border-[#0D9488] text-white' :
                  i + 1 === step ? 'bg-[#4F46E5] border-[#4F46E5] text-white' :
                  'bg-white border-[#E2E8F0] text-[#64748B]'
                }`}>
                  {i + 1 < step ? <Check className="w-3 h-3" /> : i + 1}
                </div>
                {i < cfg.steps.length - 1 && <div className={`w-8 h-0.5 ${i + 1 < step ? 'bg-[#0D9488]' : 'bg-[#E2E8F0]'}`} />}
              </div>
            ))}
          </div>

          <h1 className="text-xl font-bold text-[#0F172A] text-center mb-1" style={{ fontFamily: 'Fredoka, sans-serif' }}>
            {cfg.steps[step - 1]}
          </h1>

          {error && (
            <div
              className="bg-[#FFE4E6] border-2 border-[#E11D48] rounded-xl p-3 my-4 text-[#E11D48] text-sm font-semibold"
              role="alert"
              aria-live="assertive"
              id="signup-error-msg"
              data-testid="signup-error"
            >
              {error}
            </div>
          )}

          {/* ── STEP 1: Account (all roles) ── */}
          {step === 1 && (
            <form className="space-y-4 mt-4" onSubmit={(e) => {
              e.preventDefault();
              if (!form.name.trim()) return setError("Please enter your name");
              if (!form.email.trim()) return setError("Please enter your email");
              if (form.password.length < 8) return setError("Password must be at least 8 characters");
              if (!/[A-Z]/.test(form.password)) return setError("Password must contain an uppercase letter");
              if (!/\d/.test(form.password)) return setError("Password must contain a digit");
              setError(""); setStep(2);
            }} autoComplete="on">
              <div>
                <Label htmlFor="name" className="text-[#0F172A] font-bold mb-1.5 block">Full Name</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#64748B]" aria-hidden="true" />
                  <Input id="name" value={form.name} onChange={(e) => updateForm("name", e.target.value)}
                    placeholder="Your full name" autoComplete="name"
                    aria-required="true"
                    aria-describedby={error ? "signup-error-msg" : undefined}
                    className="pl-10 h-12 border-2 border-[#1E293B] rounded-xl" data-testid="signup-name-input" />
                </div>
              </div>
              <div>
                <Label htmlFor="email" className="text-[#0F172A] font-bold mb-1.5 block">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#64748B]" aria-hidden="true" />
                  <Input id="email" type="email" value={form.email} onChange={(e) => updateForm("email", e.target.value)}
                    placeholder="your@email.com" autoComplete="email"
                    aria-required="true"
                    className="pl-10 h-12 border-2 border-[#1E293B] rounded-xl" data-testid="signup-email-input" />
                </div>
              </div>
              <div>
                <Label htmlFor="password" className="text-[#0F172A] font-bold mb-1.5 block">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#64748B]" aria-hidden="true" />
                  <Input id="password" type={showPassword ? "text" : "password"} value={form.password}
                    onChange={(e) => updateForm("password", e.target.value)}
                    placeholder="Min 8 chars, 1 uppercase, 1 digit"
                    autoComplete="new-password"
                    aria-required="true"
                    aria-describedby="password-hint"
                    className="pl-10 pr-10 h-12 border-2 border-[#1E293B] rounded-xl" data-testid="signup-password-input" />
                  <button type="button" onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B]"
                    aria-label={showPassword ? "Hide password" : "Show password"}>
                    {showPassword ? <EyeOff className="w-5 h-5" aria-hidden="true" /> : <Eye className="w-5 h-5" aria-hidden="true" />}
                  </button>
                </div>
                <p id="password-hint" className="text-xs text-[#64748B] mt-1">Minimum 8 characters, 1 uppercase letter, 1 digit</p>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setStep(0)} className="neura-btn bg-white text-[#0F172A] flex-1 h-12" data-testid="signup-back-role">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button type="submit" className="neura-btn bg-[#4F46E5] text-white flex-1 h-12" data-testid="signup-next-step-1">
                  Next <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}

          {/* ── STEP 2: Student Profile ── */}
          {step === 2 && role === "student" && (
            <div className="space-y-4 mt-4">
              <div>
                <Label htmlFor="grade-select" className="text-[#0F172A] font-bold mb-1.5 block">Your Class / Grade</Label>
                <NativeSelect
                  id="grade-select"
                  value={form.grade_level}
                  onChange={(v) => updateForm("grade_level", v)}
                  options={GRADES}
                  testId="signup-grade-select"
                />
              </div>
              <div>
                <Label htmlFor="disability-select" className="text-[#0F172A] font-bold mb-1.5 block">Disability Type</Label>
                <NativeSelect
                  id="disability-select"
                  value={form.disability_type}
                  onChange={(v) => updateForm("disability_type", v)}
                  options={DISABILITY_TYPES}
                  testId="signup-disability-select"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button onClick={() => setStep(1)} className="neura-btn bg-white text-[#0F172A] flex-1 h-12">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button onClick={() => { setError(""); setStep(3); }} className="neura-btn bg-[#4F46E5] text-white flex-1 h-12" data-testid="signup-next-step-2">
                  Next <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ── STEP 3: Student Avatar ── */}
          {step === 3 && role === "student" && (
            <div className="space-y-3 mt-3">
              <div className="grid grid-cols-4 gap-2">
                {AVATARS.map((a) => (
                  <button key={a.id} onClick={() => updateForm("avatar", a.id)}
                    className={`relative p-3 rounded-2xl border-2 transition-all text-center ${
                      form.avatar === a.id ? 'border-[#4F46E5] bg-[#EEF2FF] shadow-[3px_3px_0px_#4F46E5]' : 'border-[#E2E8F0] hover:border-[#1E293B]'
                    }`}
                    aria-label={`Select ${a.name} avatar`} data-testid={`avatar-${a.id}`}>
                    <span className="text-2xl block">{a.emoji}</span>
                    <span className="text-xs font-bold text-[#334155] mt-0.5 block leading-tight">{a.name}</span>
                    {form.avatar === a.id && (
                      <div className="absolute -top-1 -right-1 w-5 h-5 bg-[#4F46E5] rounded-full flex items-center justify-center">
                        <Check className="w-3 h-3 text-white" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={() => setStep(2)} className="neura-btn bg-white text-[#0F172A] flex-1 h-12">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button onClick={handleSubmit} disabled={loading} className="neura-btn bg-[#0D9488] text-white flex-1 h-12 disabled:opacity-50" data-testid="signup-submit-btn">
                  {loading ? "Creating your twin..." : <><Check className="w-4 h-4" /> Create Account</>}
                </button>
              </div>
            </div>
          )}

          {/* ── STEP 2: Teacher School Info ── */}
          {step === 2 && role === "teacher" && (
            <div className="space-y-4 mt-4">
              <div>
                <Label htmlFor="teacher-school" className="text-[#0F172A] font-bold mb-1.5 block">School Name</Label>
                <div className="relative">
                  <School className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#64748B]" aria-hidden="true" />
                  <Input id="teacher-school" value={form.school_name} onChange={(e) => updateForm("school_name", e.target.value)}
                    placeholder="Your school name" className="pl-10 h-12 border-2 border-[#1E293B] rounded-xl" data-testid="signup-school-input" />
                </div>
              </div>
              <div>
                <Label htmlFor="teacher-subject" className="text-[#0F172A] font-bold mb-1.5 block">Subject Specialization</Label>
                <NativeSelect
                  id="teacher-subject"
                  value={form.subject_specialization}
                  onChange={(v) => updateForm("subject_specialization", v)}
                  options={SUBJECTS}
                  testId="signup-subject-select"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={() => setStep(1)} className="neura-btn bg-white text-[#0F172A] flex-1 h-12">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button onClick={() => { setError(""); setStep(3); }} className="neura-btn bg-[#0D9488] text-white flex-1 h-12" data-testid="signup-teacher-next">
                  Next <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ── STEP 3: Teacher Classes ── */}
          {step === 3 && role === "teacher" && (
            <div className="space-y-4 mt-4">
              <div>
                <Label className="text-[#0F172A] font-bold mb-2 block flex items-center gap-2">
                  <Layers className="w-4 h-4" /> Classes You Teach (select all that apply)
                </Label>
                <div className="grid grid-cols-3 gap-2">
                  {GRADES.map((g) => (
                    <button key={g.value} onClick={() => toggleClass(g.value)}
                      className={`py-2 px-3 rounded-xl border-2 text-sm font-bold transition-all ${
                        selectedClasses.includes(g.value)
                          ? 'border-[#0D9488] bg-[#CCFBF1] text-[#0F766E]'
                          : 'border-[#E2E8F0] text-[#334155] hover:border-[#1E293B]'
                      }`}
                      data-testid={`teacher-class-${g.value}`}>
                      {g.label}
                    </button>
                  ))}
                </div>
                {selectedClasses.length > 0 && (
                  <p className="text-xs text-[#0D9488] font-bold mt-2">{selectedClasses.length} class(es) selected</p>
                )}
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={() => setStep(2)} className="neura-btn bg-white text-[#0F172A] flex-1 h-12">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button onClick={handleSubmit} disabled={loading} className="neura-btn bg-[#0D9488] text-white flex-1 h-12 disabled:opacity-50" data-testid="signup-submit-btn">
                  {loading ? "Creating..." : <><Check className="w-4 h-4" /> Register</>}
                </button>
              </div>
            </div>
          )}

          {/* ── STEP 2: Parent Children Info ── */}
          {step === 2 && role === "parent" && (
            <div className="space-y-4 mt-4">
              <div>
                <Label className="text-[#0F172A] font-bold mb-2 block">Your Child's Class / Grade</Label>
                <p className="text-sm text-[#64748B] mb-3">Select all grades that apply (you can have multiple children)</p>
                <div className="grid grid-cols-3 gap-2">
                  {GRADES.map((g) => (
                    <button key={g.value} onClick={() => toggleChildGrade(g.value)}
                      className={`py-2 px-3 rounded-xl border-2 text-sm font-bold transition-all ${
                        selectedChildGrades.includes(g.value)
                          ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]'
                          : 'border-[#E2E8F0] text-[#334155] hover:border-[#1E293B]'
                      }`}
                      data-testid={`parent-grade-${g.value}`}>
                      {g.label}
                    </button>
                  ))}
                </div>
                {selectedChildGrades.length > 0 && (
                  <p className="text-xs font-bold mt-2 text-[#D97706]">{selectedChildGrades.length} grade(s) selected</p>
                )}
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={() => setStep(1)} className="neura-btn bg-white text-[#0F172A] flex-1 h-12">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button onClick={handleSubmit} disabled={loading} className="neura-btn bg-[#D97706] text-white flex-1 h-12 disabled:opacity-50" data-testid="signup-submit-btn">
                  {loading ? "Creating..." : <><Check className="w-4 h-4" /> Register</>}
                </button>
              </div>
            </div>
          )}

          <p className="text-center text-sm text-[#334155] mt-4">
            Already have an account?{" "}
            <Link to="/login" className="text-[#4F46E5] font-bold hover:underline" data-testid="signup-login-link">Sign In</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
