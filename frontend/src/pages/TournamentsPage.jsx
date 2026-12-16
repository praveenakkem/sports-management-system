import { useCallback, useEffect, useState } from "react";
import { Calendar, Edit2, MapPin, Plus, Search, Trash2, Trophy, Users } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useDebounce } from "../hooks/useDebounce";
import { getErrorMessage, sportsAPI, teamsAPI, tournamentsAPI } from "../services/api";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Modal } from "../components/Modal";
import { Pagination } from "../components/Pagination";
import { EmptyState, LoadingSpinner, StatusBadge } from "../components/StatusBadge";

const EMPTY_FORM = {
  name: "",
  sport_id: "",
  start_date: "",
  end_date: "",
  venue: "",
  description: "",
  max_teams: 8,
  registration_deadline: "",
  status: "Upcoming",
  win_points: 3,
  draw_points: 1,
  loss_points: 0,
};

export function TournamentsPage() {
  const { isAdmin } = useAuth();
  const { addToast } = useToast();

  const [tournaments, setTournaments] = useState([]);
  const [sports, setSports] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search);
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, total_pages: 1 });

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [detailTour, setDetailTour] = useState(null);
  const [regTeamId, setRegTeamId] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadTournaments = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, sRes, tmRes] = await Promise.all([
        tournamentsAPI.list({
          search: debouncedSearch || undefined,
          status: statusFilter !== "All" ? statusFilter : undefined,
          page,
          page_size: 9,
        }),
        sportsAPI.list({ page: 1, page_size: 100 }),
        teamsAPI.list({ status: "Active", page: 1, page_size: 100 }),
      ]);
      setTournaments(tRes.data.items);
      setMeta({ total: tRes.data.total, total_pages: tRes.data.total_pages });
      setSports(sRes.data.items);
      setTeams(tmRes.data.items);
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to load tournaments."), "error");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, page, addToast]);

  useEffect(() => {
    loadTournaments();
  }, [loadTournaments]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, sport_id: sports[0]?.id || "" });
    setModalOpen(true);
  };

  const openEdit = (t) => {
    setEditing(t);
    setForm({
      name: t.name,
      sport_id: t.sport_id,
      start_date: t.start_date,
      end_date: t.end_date,
      venue: t.venue,
      description: t.description || "",
      max_teams: t.max_teams,
      registration_deadline: t.registration_deadline,
      status: t.status,
      win_points: t.win_points,
      draw_points: t.draw_points,
      loss_points: t.loss_points,
    });
    setModalOpen(true);
  };

  const openTeamsModal = async (tId) => {
    try {
      const res = await tournamentsAPI.get(tId);
      setDetailTour(res.data);
      setRegTeamId("");
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to load tournament teams."), "error");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        sport_id: Number(form.sport_id),
        max_teams: Number(form.max_teams),
        win_points: Number(form.win_points),
        draw_points: Number(form.draw_points),
        loss_points: Number(form.loss_points),
      };
      if (editing) {
        await tournamentsAPI.update(editing.id, payload);
        addToast(`Updated tournament '${payload.name}'.`);
      } else {
        await tournamentsAPI.create(payload);
        addToast(`Created tournament '${payload.name}'.`);
      }
      setModalOpen(false);
      loadTournaments();
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to save tournament."), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleRegisterTeam = async (e) => {
    e.preventDefault();
    if (!detailTour || !regTeamId) return;
    try {
      const res = await tournamentsAPI.registerTeam(detailTour.id, Number(regTeamId));
      setDetailTour(res.data);
      setRegTeamId("");
      addToast("Team registered in tournament!");
      loadTournaments();
    } catch (err) {
      addToast(getErrorMessage(err, "Unable to register team."), "error");
    }
  };

  const handleWithdrawTeam = async (teamId) => {
    if (!detailTour) return;
    try {
      const res = await tournamentsAPI.withdrawTeam(detailTour.id, teamId);
      setDetailTour(res.data);
      addToast("Team withdrawn from tournament.");
      loadTournaments();
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to withdraw team."), "error");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await tournamentsAPI.delete(deleteTarget.id);
      addToast(`Deleted tournament '${deleteTarget.name}'.`);
      setDeleteTarget(null);
      loadTournaments();
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to delete tournament."), "error");
    } finally {
      setDeleting(false);
    }
  };

  const eligibleTeams = detailTour
    ? teams.filter(
        (tm) =>
          tm.sport_id === detailTour.sport_id &&
          !detailTour.participating_teams.some((pt) => pt.team_id === tm.id)
      )
    : [];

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
              placeholder="Search tournaments or venue..."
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
            <option value="All">All Statuses</option>
            <option value="Upcoming">Upcoming</option>
            <option value="Registration Open">Registration Open</option>
            <option value="Ongoing">Ongoing</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-navy-900 to-blue-700 hover:from-navy-800 hover:to-blue-600 text-white text-sm font-bold shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            Create Tournament
          </button>
        )}
      </div>

      {loading ? (
        <LoadingSpinner label="Loading tournaments..." />
      ) : tournaments.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title="No tournaments found"
          description="Create a tournament or change your filters."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {tournaments.map((t) => (
              <div
                key={t.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-orange-600">
                        {t.sport_name}
                      </span>
                      <h3 className="text-lg font-extrabold text-navy-900 mt-0.5">{t.name}</h3>
                    </div>
                    <StatusBadge status={t.status} />
                  </div>

                  <p className="text-xs text-slate-500 mt-2 line-clamp-2">
                    {t.description || "Official SportsHub competitive tournament."}
                  </p>

                  <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span>
                        {t.start_date} to {t.end_date} (Reg deadline: {t.registration_deadline})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                      <span>{t.venue}</span>
                    </div>
                  </div>

                  <div className="mt-4 bg-slate-50 rounded-xl p-3 border border-slate-100">
                    <div className="flex items-center justify-between text-xs font-bold mb-1">
                      <span className="text-navy-900">
                        Teams: {t.registered_teams_count} / {t.max_teams}
                      </span>
                      <span className="text-blue-600">{t.progress_percentage}% Progress</span>
                    </div>
                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full"
                        style={{ width: `${t.progress_percentage}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1.5">
                      Scoring: Win {t.win_points} pts • Draw {t.draw_points} pt • Loss {t.loss_points} pt
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openTeamsModal(t.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-orange-500"
                  >
                    <Users className="w-3.5 h-3.5" />
                    Participating Teams
                  </button>
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(t)}
                        className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(t)}
                        className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <Pagination page={page} totalPages={meta.total_pages} total={meta.total} onPageChange={setPage} />
        </>
      )}

      {/* Create/Edit Tournament Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : "Create Tournament"}
        subtitle="Configure schedule, venue, team limit, and scoring rules."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Tournament Name
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Sport</label>
              <select
                required
                value={form.sport_id}
                onChange={(e) => setForm({ ...form, sport_id: e.target.value })}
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
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Upcoming">Upcoming</option>
                <option value="Registration Open">Registration Open</option>
                <option value="Ongoing">Ongoing</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Start Date</label>
              <input
                type="date"
                required
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">End Date</label>
              <input
                type="date"
                required
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Registration Deadline
              </label>
              <input
                type="date"
                required
                value={form.registration_deadline}
                onChange={(e) => setForm({ ...form, registration_deadline: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Max Teams</label>
              <input
                type="number"
                min={2}
                required
                value={form.max_teams}
                onChange={(e) => setForm({ ...form, max_teams: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Venue</label>
              <input
                required
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Win Points</label>
              <input
                type="number"
                min={0}
                value={form.win_points}
                onChange={(e) => setForm({ ...form, win_points: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Draw Pts</label>
                <input
                  type="number"
                  min={0}
                  value={form.draw_points}
                  onChange={(e) => setForm({ ...form, draw_points: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Loss Pts</label>
                <input
                  type="number"
                  min={0}
                  value={form.loss_points}
                  onChange={(e) => setForm({ ...form, loss_points: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Description</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : editing ? "Update Tournament" : "Create Tournament"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Participating Teams Modal */}
      <Modal
        isOpen={Boolean(detailTour)}
        onClose={() => setDetailTour(null)}
        title={detailTour ? `${detailTour.name} — Teams` : "Teams"}
        subtitle={
          detailTour
            ? `${detailTour.registered_teams_count}/${detailTour.max_teams} teams registered`
            : ""
        }
      >
        {detailTour && (
          <div className="space-y-4">
            {isAdmin && detailTour.registered_teams_count < detailTour.max_teams && (
              <form onSubmit={handleRegisterTeam} className="flex gap-2">
                <select
                  required
                  value={regTeamId}
                  onChange={(e) => setRegTeamId(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select {detailTour.sport_name} team to register...</option>
                  {eligibleTeams.map((tm) => (
                    <option key={tm.id} value={tm.id}>
                      {tm.name} ({tm.capacity_display})
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                >
                  Register Team
                </button>
              </form>
            )}

            {detailTour.participating_teams.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">No teams registered yet.</p>
            ) : (
              <div className="space-y-2">
                {detailTour.participating_teams.map((pt) => (
                  <div
                    key={pt.team_id}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    <div>
                      <p className="text-sm font-bold text-navy-900">{pt.team_name}</p>
                      <p className="text-xs text-slate-500">
                        Captain: {pt.captain_name || "Unassigned"} • {pt.member_count}/{pt.max_capacity} Players
                      </p>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleWithdrawTeam(pt.team_id)}
                        className="text-xs font-bold text-red-600 hover:underline"
                      >
                        Withdraw
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Tournament"
        message={`Delete '${deleteTarget?.name}' and all its scheduled matches and standings?`}
        confirmLabel="Delete Tournament"
      />
    </div>
  );
}
