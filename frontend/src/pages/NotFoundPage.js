import { Link } from "react-router-dom";
import { Brain, Home, AlertTriangle } from "lucide-react";
import { useGradeTheme } from "@/lib/useGradeTheme";

const MASCOT_URL = "/mascot.svg";

export default function NotFoundPage() {
  const { isJunior, isSenior, headingFont } = useGradeTheme();

  return (
    <div className={`min-h-screen flex items-center justify-center px-6 ${isSenior ? "bg-[#F8F9FB]" : "bg-[#FDFAF5]"}`} data-testid="not-found-page">
      <main id="main-content" className="text-center max-w-md">
        {isJunior ? (
          <img src={MASCOT_URL} alt="NeuraLearn mascot looking confused" className="w-32 h-32 mx-auto mb-6 opacity-80 float-animation" />
        ) : (
          <div className="w-20 h-20 rounded-2xl bg-[#EEF2FF] border border-[#4F46E5]/30 flex items-center justify-center mx-auto mb-6">
            <AlertTriangle className="w-10 h-10 text-[#4F46E5]" aria-hidden="true" />
          </div>
        )}
        <h1 className="text-6xl font-bold mb-2 text-[#0F172A] sr-gradient-text" style={headingFont}>404</h1>
        <h2 className="text-2xl font-bold mb-4 text-[#334155]" style={headingFont}>
          {isJunior ? "Oops! Page Not Found 😕" : "Page Not Found"}
        </h2>
        <p className="mb-8 text-lg text-[#64748B]">
          {isJunior
            ? "It seems like you've wandered off the learning path. Let's get you back!"
            : "The requested route does not exist. Navigate back to continue."}
        </p>
        <Link to="/">
          <button className={`neura-btn text-lg px-8 h-14 bg-[#4F46E5] text-white ${isSenior ? "border-[#163C6B]" : "border-[#1E293B]"}`} data-testid="go-home-btn">
            <Home className="w-5 h-5" aria-hidden="true" /> {isJunior ? "Go Home 🧠" : "Go Home"}
          </button>
        </Link>
      </main>
    </div>
  );
}
