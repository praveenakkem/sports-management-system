import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  Calendar,
  CheckCircle2,
  Clock,
  Trophy,
  Users,
  UsersRound,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { dashboardAPI, getErrorMessage } from "../services/api";
import { LoadingSpinner, StatusBadge } from "../components/StatusBadge";
import { useToast } from "../context/ToastContext";

export function DashboardPage() {
  const { addToast } = useToast();
  const [stats, setStats] = useState(null);
  const [charts, setCharts] = useState(null);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [statsRes, chartsRes, actRes] = await Promise.all([
          dashboardAPI.stats(),
          dashboardAPI.charts(),
          dashboardAPI.recentActivities(8),
        ]);
        if (!mounted) return;
        setStats(statsRes.data);
        setCharts(chartsRes.data);
        setActivities(actRes.data);
      } catch (err) {
        addToast(getErrorMessage(err, "Failed to load dashboard data."), "error");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [addToast]);

  if (loading) {
    return <LoadingSpinner label="Loading SportsHub analytics..." />;
  }

  const statCards = [
    {
      label: "Total Sports",
      value: stats?.total_sports ?? 0,
      icon: Activity,
      accent: "from-blue-600 to-blue-500",
      to: "/sports",
    },
    {
      label: "Total Players",
      value: stats?.total_players ?? 0,
      icon: Users,
      accent: "from-navy-800 to-navy-700",
      to: "/players",
    },
    {
      label: "Total Teams",
      value: stats?.total_teams ?? 0,
      icon: UsersRound,
      accent: "from-indigo-600 to-blue-600",
      to: "/teams",
    },
    {
      label: "Total Tournaments",
      value: stats?.total_tournaments ?? 0,
      icon: Trophy,
      accent: "from-orange-500 to-amber-500",
      to: "/tournaments",
    },
    {
      label: "Upcoming Matches",
      value: stats?.upcoming_matches ?? 0,
      icon: Calendar,
      accent: "from-cyan-600 to-blue-600",
      to: "/matches",
    },
    {
      label: "Completed Matches",
      value: stats?.completed_matches ?? 0,
      icon: CheckCircle2,
      accent: "from-emerald-600 to-teal-500",
      to: "/results",
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="group bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-md hover:border-blue-300 transition-all"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                  {card.label}
                </span>
                <div
                  className={`w-9 h-9 rounded-xl bg-gradient-to-br ${card.accent} flex items-center justify-center text-white shadow-sm group-hover:scale-105 transition`}
                >
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-navy-900 mt-3">{card.value}</p>
            </Link>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-navy-900">Sports Distribution</h3>
              <p className="text-xs text-slate-500">Registered players & active teams per sport</p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts?.sports_distribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="sport_name" tick={{ fontSize: 12, fill: "#475569" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#475569" }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="players_count" name="Players" fill="#2563eb" radius={[6, 6, 0, 0]} />
                <Bar dataKey="teams_count" name="Teams" fill="#f97316" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-navy-900">Player Registrations</h3>
              <p className="text-xs text-slate-500">Monthly player onboarding trend</p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts?.player_registrations || []}>
                <defs>
                  <linearGradient id="regGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#475569" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#475569" }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="registrations"
                  name="Registrations"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  fill="url(#regGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Upcoming Matches & Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-navy-900">Upcoming Matches</h3>
              <p className="text-xs text-slate-500">Next scheduled fixtures across tournaments</p>
            </div>
            <Link to="/matches" className="text-xs font-bold text-blue-600 hover:text-orange-500">
              View All →
            </Link>
          </div>
          {charts?.upcoming_matches_list?.length ? (
            <div className="space-y-3">
              {charts.upcoming_matches_list.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-orange-600 uppercase">{m.sport_name}</span>
                      <span className="text-xs text-slate-400">•</span>
                      <span className="text-xs font-medium text-slate-500">{m.tournament_name}</span>
                    </div>
                    <p className="text-sm font-bold text-navy-900 mt-1">
                      {m.team_a_name} <span className="text-slate-400 font-normal">vs</span> {m.team_b_name}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">{m.venue}</p>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5">
                    <StatusBadge status={m.status} />
                    <span className="text-xs font-semibold text-navy-800">
                      {m.match_date} • {String(m.match_time).slice(0, 5)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-8 text-center">No upcoming matches scheduled.</p>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-navy-900">Recent Activities</h3>
              <p className="text-xs text-slate-500">Live system audit feed</p>
            </div>
            <Clock className="w-4 h-4 text-slate-400" />
          </div>
          {activities.length ? (
            <div className="space-y-3.5">
              {activities.map((act) => (
                <div key={act.id} className="flex items-start gap-3 pb-3 border-b border-slate-100 last:border-0 last:pb-0">
                  <span className="mt-1 w-2 h-2 rounded-full bg-orange-500 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-700 leading-snug">{act.description}</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {act.user_name} • {new Date(act.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-8 text-center">No recent activity logged.</p>
          )}
        </div>
      </div>

      {/* Tournament Statistics */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-navy-900">Tournament Statistics</h3>
            <p className="text-xs text-slate-500">Team participation and match completion progress</p>
          </div>
          <Link to="/tournaments" className="text-xs font-bold text-blue-600 hover:text-orange-500">
            Manage Tournaments →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                <th className="pb-3 pr-4">Tournament</th>
                <th className="pb-3 pr-4">Sport</th>
                <th className="pb-3 pr-4">Teams</th>
                <th className="pb-3 pr-4">Matches</th>
                <th className="pb-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(charts?.tournament_statistics || []).map((t) => (
                <tr key={t.tournament_id} className="hover:bg-slate-50/70">
                  <td className="py-3 pr-4 font-semibold text-navy-900">{t.name}</td>
                  <td className="py-3 pr-4 text-slate-600">{t.sport_name}</td>
                  <td className="py-3 pr-4 font-medium">
                    {t.registered_teams} / {t.max_teams}
                  </td>
                  <td className="py-3 pr-4 font-medium">
                    {t.completed_matches} / {t.total_matches} completed
                  </td>
                  <td className="py-3">
                    <StatusBadge status={t.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
