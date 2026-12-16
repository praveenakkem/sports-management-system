import { useCallback, useEffect, useState } from "react";
import { Calendar, CheckCircle2, Edit2, Plus, Search, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useDebounce } from "../hooks/useDebounce";
import { getErrorMessage, matchesAPI, sportsAPI, teamsAPI, tournamentsAPI } from "../services/api";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Modal } from "../components/Modal";
import { Pagination } from "../components/Pagination";
import { EmptyState, LoadingSpinner, StatusBadge } from "../components/StatusBadge";

export function MatchesPage() {
  const { isAdmin } = useAuth();
  const { addToast } = useToast();

  const [matches, setMatches] = useState([]);
  const [sports, setSports] = useState([]);
  const [teams, setTeams] = useState([]);
  const [tournaments, setTournaments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search);
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, total_pages: 1 });

  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [form, setForm] = useState({
    tournament_id: "",
    sport_id: "",
    team_a_id: "",
    team_b_id: "",
    match_date: "",
    match_time: "17:00",
    venue: "",
    notes: "",
  });
  const [saving, setSaving] = useState(false);

  const [resultTarget, setResultTarget] = useState(null);
  const [scores, setScores] = useState({ team_a_score: 0, team_b_score: 0, notes: "" });
  const [recording, setRecording] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({
    match_date: "",
    match_time: "",
    venue: "",
    status: "Scheduled",
    notes: "",
  });
  const [updating, setUpdating] = useState(false);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, sRes, tmRes, trRes] = await Promise.all([
        matchesAPI.list({
          search: debouncedSearch || undefined,
          status: statusFilter !== "All" ? statusFilter : undefined,
          page,
          page_size: 10,
        }),
        sportsAPI.list({ page: 1, page_size: 100 }),
        teamsAPI.list({ status: "Active", page: 1, page_size: 100 }),
        tournamentsAPI.list({ page: 1, page_size: 100 }),
      ]);
      setMatches(mRes.data.items);
      setMeta({ total: mRes.data.total, total_pages: mRes.data.total_pages });
      setSports(sRes.data.items);
      setTeams(tmRes.data.items);
      setTournaments(trRes.data.items);
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to load matches."), "error");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, page, addToast]);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  const openSchedule = () => {
    const firstSport = sports[0];
    const sportTeams = teams.filter((t) => t.sport_id === firstSport?.id);
    setForm({
      tournament_id: "",
      sport_id: firstSport?.id || "",
      team_a_id: sportTeams[0]?.id || "",
      team_b_id: sportTeams[1]?.id || "",
      match_date: new Date().toISOString().slice(0, 10),
      match_time: "17:00",
      venue: "",
      notes: "",
    });
    setScheduleOpen(true);
  };

  const handleSchedule = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await matchesAPI.create({
        tournament_id: form.tournament_id ? Number(form.tournament_id) : null,
        sport_id: Number(form.sport_id),
        team_a_id: Number(form.team_a_id),
        team_b_id: Number(form.team_b_id),
        match_date: form.match_date,
        match_time: form.match_time.length === 5 ? `${form.match_time}:00` : form.match_time,
        venue: form.venue,
        notes: form.notes,
      });
      addToast("Match scheduled successfully!");
      setScheduleOpen(false);
      loadMatches();
    } catch (err) {
      addToast(getErrorMessage(err, "Unable to schedule match."), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleRecordResult = async (e) => {
    e.preventDefault();
    if (!resultTarget) return;
    setRecording(true);
    try {
      await matchesAPI.recordResult(resultTarget.id, {
        team_a_score: Number(scores.team_a_score),
        team_b_score: Number(scores.team_b_score),
        notes: scores.notes,
      });
      addToast("Match result recorded & leaderboard updated!");
      setResultTarget(null);
      loadMatches();
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to record match result."), "error");
    } finally {
      setRecording(false);
    }
  };

  const handleUpdateMatch = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setUpdating(true);
    try {
      await matchesAPI.update(editTarget.id, {
        match_date: editForm.match_date,
        match_time: editForm.match_time.length === 5 ? `${editForm.match_time}:00` : editForm.match_time,
        venue: editForm.venue,
        status: editForm.status,
        notes: editForm.notes,
      });
      addToast("Match schedule updated!");
      setEditTarget(null);
      loadMatches();
    } catch (err) {
      addToast(getErrorMessage(err, "Unable to update match schedule."), "error");
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await matchesAPI.delete(deleteTarget.id);
      addToast("Match deleted.");
      setDeleteTarget(null);
      loadMatches();
    } catch (err) {
      addToast(getErrorMessage(err, "Unable to delete match."), "error");
    } finally {
      setDeleting(false);
    }
  };

  const sportTeams = teams.filter((t) => String(t.sport_id) === String(form.sport_id));
  const sportTournaments = tournaments.filter((tr) => String(tr.sport_id) === String(form.sport_id));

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
              placeholder="Search matches by team or venue..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
          >
            <option value="All">All Matches</option>
            <option value="Scheduled">Upcoming (Scheduled)</option>
            <option value="Ongoing">Ongoing</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openSchedule}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-navy-900 to-blue-700 hover:from-navy-800 hover:to-blue-600 text-white text-sm font-bold shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            Schedule Match
          </button>
        )}
      </div>

      {loading ? (
        <LoadingSpinner label="Loading match fixtures..." />
      ) : matches.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No matches found"
          description="Schedule a match or clear your status filters."
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="py-3.5 px-4">Fixture</th>
                  <th className="py-3.5 px-4">Competition</th>
                  <th className="py-3.5 px-4">Date & Venue</th>
                  <th className="py-3.5 px-4">Score / Winner</th>
                  <th className="py-3.5 px-4">Status</th>
                  {isAdmin && <th className="py-3.5 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {matches.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-navy-900">
                        {m.team_a_name} <span className="text-slate-400 font-normal">vs</span> {m.team_b_name}
                      </p>
                      <p className="text-xs font-semibold text-orange-600">{m.sport_name}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium text-slate-600">
                      {m.tournament_name}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      <p className="font-semibold text-navy-900">
                        {m.match_date} at {String(m.match_time).slice(0, 5)}
                      </p>
                      <p>{m.venue}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      {m.status === "Completed" ? (
                        <div>
                          <p className="font-extrabold text-navy-900">
                            {m.team_a_score} - {m.team_b_score}
                          </p>
                          <p className="text-emerald-700 font-semibold">
                            {m.is_draw ? "Match Drawn" : `Winner: ${m.winner_team_name}`}
                          </p>
                        </div>
                      ) : (
                        <span className="text-slate-400">Pending</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={m.status} />
                    </td>
                    {isAdmin && (
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {m.status !== "Cancelled" && (
                            <button
                              type="button"
                              onClick={() => {
                                setResultTarget(m);
                                setScores({
                                  team_a_score: m.team_a_score ?? 0,
                                  team_b_score: m.team_b_score ?? 0,
                                  notes: m.notes || "",
                                });
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {m.status === "Completed" ? "Edit Result" : "Record Result"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditTarget(m);
                              setEditForm({
                                match_date: m.match_date,
                                match_time: String(m.match_time).slice(0, 5),
                                venue: m.venue,
                                status: m.status,
                                notes: m.notes || "",
                              });
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                            title="Edit Schedule / Status"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(m)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 pb-4">
            <Pagination page={page} totalPages={meta.total_pages} total={meta.total} onPageChange={setPage} />
          </div>
        </div>
      )}

      {/* Schedule Match Modal */}
      <Modal
        isOpen={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        title="Schedule New Match"
        subtitle="Conflicts and same-team matchups are blocked automatically."
      >
        <form onSubmit={handleSchedule} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Sport</label>
              <select
                required
                value={form.sport_id}
                onChange={(e) => {
                  const sid = e.target.value;
                  const matching = teams.filter((t) => String(t.sport_id) === String(sid));
                  setForm({
                    ...form,
                    sport_id: sid,
                    tournament_id: "",
                    team_a_id: matching[0]?.id || "",
                    team_b_id: matching[1]?.id || "",
                  });
                }}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500"
              >
                {sports.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Tournament (Optional)
              </label>
              <select
                value={form.tournament_id}
                onChange={(e) => setForm({ ...form, tournament_id: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Friendly / Standalone Match</option>
                {sportTournaments.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Team A</label>
              <select
                required
                value={form.team_a_id}
                onChange={(e) => setForm({ ...form, team_a_id: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Select Team A...</option>
                {sportTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Team B</label>
              <select
                required
                value={form.team_b_id}
                onChange={(e) => setForm({ ...form, team_b_id: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Select Team B...</option>
                {sportTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Match Date</label>
              <input
                type="date"
                required
                value={form.match_date}
                onChange={(e) => setForm({ ...form, match_date: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Match Time</label>
              <input
                type="time"
                required
                value={form.match_time}
                onChange={(e) => setForm({ ...form, match_time: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Venue</label>
              <input
                required
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
                placeholder="e.g. National Stadium"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setScheduleOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? "Scheduling..." : "Schedule Match"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Match Result Modal */}
      <Modal
        isOpen={Boolean(resultTarget)}
        onClose={() => setResultTarget(null)}
        title="Record Match Result"
        subtitle={resultTarget ? `${resultTarget.team_a_name} vs ${resultTarget.team_b_name}` : ""}
        maxWidth="max-w-md"
      >
        {resultTarget && (
          <form onSubmit={handleRecordResult} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  {resultTarget.team_a_name} Score
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={scores.team_a_score}
                  onChange={(e) => setScores({ ...scores, team_a_score: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  {resultTarget.team_b_name} Score
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={scores.team_b_score}
                  onChange={(e) => setScores({ ...scores, team_b_score: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Match Summary</label>
              <textarea
                rows={2}
                value={scores.notes}
                onChange={(e) => setScores({ ...scores, notes: e.target.value })}
                placeholder="Key highlights..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setResultTarget(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={recording}
                className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
              >
                {recording ? "Saving..." : "Save & Update Standings"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Edit Match Schedule Modal */}
      <Modal
        isOpen={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit Match Schedule"
        subtitle={editTarget ? `${editTarget.team_a_name} vs ${editTarget.team_b_name}` : ""}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleUpdateMatch} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Match Date</label>
              <input
                type="date"
                required
                value={editForm.match_date}
                onChange={(e) => setEditForm({ ...editForm, match_date: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Match Time</label>
              <input
                type="time"
                required
                value={editForm.match_time}
                onChange={(e) => setEditForm({ ...editForm, match_time: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Venue</label>
            <input
              required
              value={editForm.venue}
              onChange={(e) => setEditForm({ ...editForm, venue: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Status</label>
            <select
              value={editForm.status}
              onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="Scheduled">Scheduled</option>
              <option value="Ongoing">Ongoing</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Notes</label>
            <textarea
              rows={2}
              value={editForm.notes}
              onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updating}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
            >
              {updating ? "Updating..." : "Save Changes"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Match"
        message={`Delete match '${deleteTarget?.team_a_name} vs ${deleteTarget?.team_b_name}'? Tournament standings will recalculate automatically.`}
        confirmLabel="Delete Match"
      />
    </div>
  );
}
