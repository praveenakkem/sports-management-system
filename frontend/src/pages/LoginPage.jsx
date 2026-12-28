import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowRight, Lock, Mail, Trophy } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../services/api";

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      addToast(`Welcome back, ${user.full_name}!`);
      navigate("/dashboard");
    } catch (err) {
      const msg = getErrorMessage(err, "Invalid email or password.");
      setError(msg);
      addToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail, demoPass) => {
    setEmail(demoEmail);
    setPassword(demoPass);
  };

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-[#050c1d] via-[#0a1936] to-[#0044cc]">
      {/* Left Hero Panel */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 bg-gradient-to-br from-[#050c1d] via-[#0b1f48] to-[#0055ff]/75 text-white relative overflow-hidden border-r border-blue-500/20">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-[#0066ff]/30 rounded-full blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-500 to-orange-500 flex items-center justify-center shadow-lg">
            <Trophy className="w-6 h-6 text-white" />
          </div>
          <span className="text-2xl font-extrabold tracking-tight">
            Sports<span className="text-orange-400">Hub</span>
          </span>
        </div>

        <div className="relative z-10 max-w-lg">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-orange-500/20 text-orange-300 border border-orange-400/30 mb-5">
            ATHLETIC OPERATIONS PLATFORM
          </span>
          <h1 className="text-4xl font-extrabold leading-tight">
            Command every sport, squad, tournament, and match in one hub.
          </h1>
          <p className="text-slate-300 mt-4 text-base leading-relaxed">
            Enforce team roster limits, automate tournament standings, schedule conflict-free fixtures, and track player performance dynamically.
          </p>
        </div>

        <div className="relative z-10 text-xs text-slate-400">
          SportsHub – Sports Management System • FastAPI + MySQL + React
        </div>
      </div>

      {/* Right Auth Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 bg-gradient-to-br from-[#050c1d] via-[#0a1936] to-[#0044cc] relative overflow-hidden">
        <div className="absolute top-12 right-12 w-72 h-72 bg-[#0066ff]/25 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 w-full max-w-md bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl shadow-blue-950/60 border border-blue-400/30 p-8">
          <div className="lg:hidden flex items-center gap-2.5 mb-6">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-orange-500 flex items-center justify-center">
              <Trophy className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-extrabold text-navy-900">
              Sports<span className="text-orange-500">Hub</span>
            </span>
          </div>

          <h2 className="text-2xl font-extrabold text-navy-900">Sign in to your account</h2>
          <p className="text-sm text-slate-500 mt-1">
            Access your SportsHub dashboard and live fixtures.
          </p>

          {error && (
            <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@sportshub.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-navy-900 to-blue-700 hover:from-navy-800 hover:to-blue-600 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-900/20 transition disabled:opacity-60"
            >
              {submitting ? "Signing in..." : "Sign In"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5">
              Quick Demo Credentials
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => fillDemo("admin@sportshub.com", "Admin@123")}
                className="px-3 py-2 rounded-xl border border-orange-200 bg-orange-50/70 hover:bg-orange-100 text-left transition"
              >
                <p className="text-xs font-bold text-orange-700">Admin Account</p>
                <p className="text-[11px] text-slate-600 truncate">admin@sportshub.com</p>
              </button>
              <button
                type="button"
                onClick={() => fillDemo("player@sportshub.com", "Player@123")}
                className="px-3 py-2 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-left transition"
              >
                <p className="text-xs font-bold text-blue-700">Player Account</p>
                <p className="text-[11px] text-slate-600 truncate">player@sportshub.com</p>
              </button>
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-slate-600">
            New player?{" "}
            <Link to="/register" className="font-bold text-blue-600 hover:text-orange-500 transition">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
