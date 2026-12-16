import { useCallback, useEffect, useState } from "react";
import { Award, Medal, Users } from "lucide-react";
import { useToast } from "../context/ToastContext";
import { getErrorMessage, leaderboardAPI, playersAPI, sportsAPI, tournamentsAPI } from "../services/api";
import { EmptyState, LoadingSpinner } from "../components/StatusBadge";

export function LeaderboardPage() {
  const { addToast } = useToast();

  const [entries, setEntries] = useState([]);
  const [tournaments, setTournaments] = useState([]);
  const [sports, setSports] = useState([]);
  const [topPlayers, setTopPlayers] = useState([]);
  const [tournamentId, setTournamentId] = useState("");
  const [sportId, setSportId] = useState("");
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [lbRes, tRes, sRes, pRes] = await Promise.all([
        leaderboardAPI.list({
          tournament_id: tournamentId || undefined,
          sport_id: sportId || undefined,
        }),
        tournamentsAPI.list({ page: 1, page_size: 100 }),
        sportsAPI.list({ page: 1, page_size: 100 }),
        playersAPI.list({ page: 1, page_size: 8 }),
      ]);
      setEntries(lbRes.data);
      setTournaments(tRes.data.items);
      setSports(sRes.data.items);
      setTopPlayers(pRes.data.items);
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to load leaderboard."), "error");
    } finally {
      setLoading(false);
    }
  }, [tournamentId, sportId, addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row gap-3">
        <select
          value={tournamentId}
          onChange={(e) => setTournamentId(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
        >
          <option value="">All Tournaments</option>
          {tournaments.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} ({t.win_points}W / {t.draw_points}D / {t.loss_points}L)
            </option>
          ))}
        </select>

        <select
          value={sportId}
          onChange={(e) => setSportId(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
        >
          <option value="">All Sports</option>
          {sports.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Calculating tournament standings..." />
      ) : entries.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No standings available"
          description="Register teams into tournaments and record match results to populate rankings."
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
            <Medal className="w-5 h-5 text-orange-500" />
            <h3 className="text-base font-bold text-navy-900">Tournament Standings & Points Table</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="py-3 px-4">Rank</th>
                  <th className="py-3 px-4">Team</th>
                  <th className="py-3 px-4">Tournament</th>
                  <th className="py-3 px-4">Sport</th>
                  <th className="py-3 px-4 text-center">P</th>
                  <th className="py-3 px-4 text-center">W</th>
                  <th className="py-3 px-4 text-center">D</th>
                  <th className="py-3 px-4 text-center">L</th>
                  <th className="py-3 px-4 text-center">Diff</th>
                  <th className="py-3 px-4 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map((row) => (
                  <tr key={`${row.tournament_id}-${row.team_id}`} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-extrabold ${
                          row.rank === 1
                            ? "bg-orange-500 text-white"
                            : row.rank === 2
                            ? "bg-blue-600 text-white"
                            : row.rank === 3
                            ? "bg-navy-800 text-white"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {row.rank}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-navy-900">{row.team_name}</td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">{row.tournament_name}</td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-blue-700">{row.sport_name}</td>
                    <td className="py-3.5 px-4 text-center font-semibold">{row.matches_played}</td>
                    <td className="py-3.5 px-4 text-center font-bold text-emerald-600">{row.wins}</td>
                    <td className="py-3.5 px-4 text-center font-semibold text-amber-600">{row.draws}</td>
                    <td className="py-3.5 px-4 text-center font-semibold text-red-600">{row.losses}</td>
                    <td className="py-3.5 px-4 text-center font-mono text-xs">
                      {row.score_diff >= 0 ? `+${row.score_diff}` : row.score_diff}
                    </td>
                    <td className="py-3.5 px-4 text-right font-extrabold text-navy-900 text-base">
                      {row.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Player Participation Summary */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <Users className="w-5 h-5 text-blue-600" />
          <h3 className="text-base font-bold text-navy-900">Player Participation Snapshot</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {topPlayers.map((p) => (
            <div key={p.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-sm font-bold text-navy-900 truncate">{p.full_name}</p>
              <p className="text-xs text-slate-500">{p.preferred_sport_name || "Multi-Sport"}</p>
              <div className="flex items-center justify-between mt-3 text-xs font-semibold">
                <span className="text-blue-700">{p.active_teams_count} Active Team(s)</span>
                <span className="text-orange-600">{p.matches_played} Matches</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
