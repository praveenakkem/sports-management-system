import { useCallback, useEffect, useState } from "react";
import { CheckSquare, Search, Trophy } from "lucide-react";
import { useToast } from "../context/ToastContext";
import { useDebounce } from "../hooks/useDebounce";
import { getErrorMessage, matchesAPI, tournamentsAPI } from "../services/api";
import { Pagination } from "../components/Pagination";
import { EmptyState, LoadingSpinner } from "../components/StatusBadge";

export function ResultsPage() {
  const { addToast } = useToast();

  const [results, setResults] = useState([]);
  const [tournaments, setTournaments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search);
  const [tournamentId, setTournamentId] = useState("");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, total_pages: 1 });

  const loadResults = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, tRes] = await Promise.all([
        matchesAPI.list({
          status: "Completed",
          search: debouncedSearch || undefined,
          tournament_id: tournamentId || undefined,
          page,
          page_size: 9,
        }),
        tournamentsAPI.list({ page: 1, page_size: 100 }),
      ]);
      setResults(mRes.data.items);
      setMeta({ total: mRes.data.total, total_pages: mRes.data.total_pages });
      setTournaments(tRes.data.items);
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to load match results."), "error");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, tournamentId, page, addToast]);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search completed matches by team or venue..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
          />
        </div>
        <select
          value={tournamentId}
          onChange={(e) => {
            setTournamentId(e.target.value);
            setPage(1);
          }}
          className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
        >
          <option value="">All Tournaments</option>
          {tournaments.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading completed results..." />
      ) : results.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No completed match results yet"
          description="Completed match scorecards and winners will appear here."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {results.map((m) => (
              <div
                key={m.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-bold mb-3">
                    <span className="text-orange-600 uppercase">{m.sport_name}</span>
                    <span className="text-slate-400">{m.match_date}</span>
                  </div>

                  <p className="text-xs font-semibold text-slate-500 mb-3">{m.tournament_name}</p>

                  <div className="bg-navy-900 text-white rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-sm font-bold ${
                          m.winner_team_id === m.team_a_id ? "text-orange-400" : "text-slate-200"
                        }`}
                      >
                        {m.team_a_name}
                      </span>
                      <span className="text-lg font-extrabold">{m.team_a_score}</span>
                    </div>
                    <div className="border-t border-white/10" />
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-sm font-bold ${
                          m.winner_team_id === m.team_b_id ? "text-orange-400" : "text-slate-200"
                        }`}
                      >
                        {m.team_b_name}
                      </span>
                      <span className="text-lg font-extrabold">{m.team_b_score}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
                    <Trophy className="w-4 h-4 text-orange-500 shrink-0" />
                    {m.is_draw ? (
                      <span>Match Drawn</span>
                    ) : (
                      <span>
                        Winner: {m.winner_team_name} • Loser: {m.loser_team_name}
                      </span>
                    )}
                  </div>
                  {m.notes && <p className="text-xs text-slate-500 mt-1.5">{m.notes}</p>}
                </div>
              </div>
            ))}
          </div>

          <Pagination page={page} totalPages={meta.total_pages} total={meta.total} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
