import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Plus, Search, ShieldCheck, UserPlus, UsersRound } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useDebounce } from "../hooks/useDebounce";
import { getErrorMessage, sportsAPI, teamRequestsAPI, teamsAPI } from "../services/api";
import { Modal } from "../components/Modal";
import { Pagination } from "../components/Pagination";
import { EmptyState, LoadingSpinner, StatusBadge } from "../components/StatusBadge";

export function TeamsPage() {
  const { isAdmin, isPlayer } = useAuth();
  const { addToast } = useToast();

  const [teams, setTeams] = useState([]);
  const [sports, setSports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search);
  const [sportFilter, setSportFilter] = useState("");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, total_pages: 1 });

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    sport_id: "",
    max_capacity: "",
    description: "",
  });
  const [saving, setSaving] = useState(false);

  const [joinTarget, setJoinTarget] = useState(null);
  const [joinMsg, setJoinMsg] = useState("");
  const [requesting, setRequesting] = useState(false);

  const loadTeams = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, sRes] = await Promise.all([
        teamsAPI.list({
          search: debouncedSearch || undefined,
          sport_id: sportFilter || undefined,
          page,
          page_size: 9,
        }),
        sportsAPI.list({ page: 1, page_size: 100 }),
      ]);
      setTeams(tRes.data.items);
      setMeta({ total: tRes.data.total, total_pages: tRes.data.total_pages });
      setSports(sRes.data.items);
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to load teams."), "error");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, sportFilter, page, addToast]);

  useEffect(() => {
    loadTeams();
  }, [loadTeams]);

  const openCreate = () => {
    const firstSport = sports[0];
    setForm({
      name: "",
      sport_id: firstSport?.id || "",
      max_capacity: firstSport?.players_required_per_team || "",
      description: "",
    });
    setCreateOpen(true);
  };

  const handleSportChange = (sid) => {
    const chosen = sports.find((s) => String(s.id) === String(sid));
    setForm((prev) => ({
      ...prev,
      sport_id: sid,
      max_capacity: chosen ? chosen.players_required_per_team : prev.max_capacity,
    }));
  };

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await teamsAPI.create({
        name: form.name,
        sport_id: Number(form.sport_id),
        max_capacity: form.max_capacity ? Number(form.max_capacity) : undefined,
        description: form.description,
      });
      addToast(`Team '${form.name}' created!`);
      setCreateOpen(false);
      loadTeams();
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to create team."), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleJoinRequest = async (e) => {
    e.preventDefault();
    if (!joinTarget) return;
    setRequesting(true);
    try {
      await teamRequestsAPI.create({ team_id: joinTarget.id, message: joinMsg });
      addToast(`Join request sent to '${joinTarget.name}'!`);
      setJoinTarget(null);
      setJoinMsg("");
    } catch (err) {
      addToast(getErrorMessage(err, "Unable to submit join request."), "error");
    } finally {
      setRequesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-1 flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search teams..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
          <select
            value={sportFilter}
            onChange={(e) => {
              setSportFilter(e.target.value);
              setPage(1);
            }}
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

        {isAdmin && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-navy-900 to-blue-700 hover:from-navy-800 hover:to-blue-600 text-white text-sm font-bold shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            Create Team
          </button>
        )}
      </div>

      {loading ? (
        <LoadingSpinner label="Loading teams..." />
      ) : teams.length === 0 ? (
        <EmptyState
          icon={UsersRound}
          title="No teams found"
          description="Create a team or adjust your sport filter."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {teams.map((team) => {
              const pct = Math.min(
                100,
                Math.round((team.current_player_count / Math.max(1, team.max_capacity)) * 100)
              );
              return (
                <div
                  key={team.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-orange-600">
                          {team.sport_name}
                        </span>
                        <h3 className="text-lg font-extrabold text-navy-900 mt-0.5">{team.name}</h3>
                      </div>
                      <StatusBadge status={team.completion_status} />
                    </div>

                    <p className="text-xs text-slate-500 mt-2 line-clamp-2">
                      {team.description || "Official club roster registered on SportsHub."}
                    </p>

                    <div className="mt-4 bg-slate-50 rounded-xl p-3 border border-slate-100">
                      <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                        <span className="text-navy-900">{team.capacity_display}</span>
                        <span className={team.available_slots > 0 ? "text-blue-600" : "text-orange-600"}>
                          {team.available_slots} slots open
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            pct >= 100 ? "bg-orange-500" : "bg-blue-600"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2 text-xs text-slate-600">
                      <ShieldCheck className="w-4 h-4 text-orange-500" />
                      <span>
                        Captain:{" "}
                        <strong className="text-navy-900">{team.captain_name || "Unassigned"}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <Link
                      to={`/teams/${team.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-orange-500"
                    >
                      View Squad
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>

                    {isPlayer && team.available_slots > 0 && team.status === "Active" && (
                      <button
                        type="button"
                        onClick={() => {
                          setJoinTarget(team);
                          setJoinMsg("");
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-orange-50 text-orange-600 hover:bg-orange-100 border border-orange-200 transition"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Request to Join
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <Pagination page={page} totalPages={meta.total_pages} total={meta.total} onPageChange={setPage} />
        </>
      )}

      {/* Create Team Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Team"
        subtitle="Team capacity defaults to the sport's required players per team."
      >
        <form onSubmit={handleCreateTeam} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Team Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Cricket Warriors"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Sport</label>
              <select
                required
                value={form.sport_id}
                onChange={(e) => handleSportChange(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500"
              >
                {sports.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.players_required_per_team} req / {s.max_players_allowed} max)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Max Capacity</label>
              <input
                type="number"
                min={1}
                required
                value={form.max_capacity}
                onChange={(e) => setForm({ ...form, max_capacity: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? "Creating..." : "Create Team"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Player Join Request Modal */}
      <Modal
        isOpen={Boolean(joinTarget)}
        onClose={() => setJoinTarget(null)}
        title={`Request to Join ${joinTarget?.name || ""}`}
        subtitle={`${joinTarget?.sport_name || ""} • ${joinTarget?.available_slots || 0} slot(s) available`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleJoinRequest} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Message to Admin / Captain
            </label>
            <textarea
              rows={3}
              value={joinMsg}
              onChange={(e) => setJoinMsg(e.target.value)}
              placeholder="Mention your playing position or experience..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setJoinTarget(null)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={requesting}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-orange-500 hover:bg-orange-600 disabled:opacity-50"
            >
              {requesting ? "Sending..." : "Submit Request"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
