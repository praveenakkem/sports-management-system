import { useCallback, useEffect, useState } from "react";
import { Edit2, Eye, Plus, Search, Trash2, Users } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useDebounce } from "../hooks/useDebounce";
import { getErrorMessage, playersAPI, sportsAPI } from "../services/api";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Modal } from "../components/Modal";
import { Pagination } from "../components/Pagination";
import { EmptyState, LoadingSpinner, StatusBadge } from "../components/StatusBadge";

const EMPTY_FORM = {
  full_name: "",
  email: "",
  phone_number: "",
  age: 22,
  gender: "Male",
  city: "",
  preferred_sport_id: "",
  status: "Active",
  create_user_account: false,
  password: "",
};

export function PlayersPage() {
  const { isAdmin } = useAuth();
  const { addToast } = useToast();

  const [players, setPlayers] = useState([]);
  const [sports, setSports] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search);
  const [sportFilter, setSportFilter] = useState("");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, total_pages: 1 });

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [detailPlayer, setDetailPlayer] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadPlayers = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, sRes] = await Promise.all([
        playersAPI.list({
          search: debouncedSearch || undefined,
          sport_id: sportFilter || undefined,
          page,
          page_size: 10,
        }),
        sportsAPI.list({ page: 1, page_size: 100 }),
      ]);
      setPlayers(pRes.data.items);
      setMeta({ total: pRes.data.total, total_pages: pRes.data.total_pages });
      setSports(sRes.data.items);
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to load players."), "error");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, sportFilter, page, addToast]);

  useEffect(() => {
    loadPlayers();
  }, [loadPlayers]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, preferred_sport_id: sports[0]?.id || "" });
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      full_name: p.full_name,
      email: p.email,
      phone_number: p.phone_number,
      age: p.age,
      gender: p.gender,
      city: p.city,
      preferred_sport_id: p.preferred_sport_id || "",
      status: p.status,
      create_user_account: false,
      password: "",
    });
    setModalOpen(true);
  };

  const openProfile = async (playerId) => {
    setDetailLoading(true);
    setDetailPlayer({ id: playerId });
    try {
      const res = await playersAPI.get(playerId);
      setDetailPlayer(res.data);
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to load player profile."), "error");
      setDetailPlayer(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        full_name: form.full_name,
        email: form.email,
        phone_number: form.phone_number,
        age: Number(form.age),
        gender: form.gender,
        city: form.city,
        preferred_sport_id: form.preferred_sport_id ? Number(form.preferred_sport_id) : null,
        status: form.status,
      };
      if (editing) {
        await playersAPI.update(editing.id, payload);
        addToast(`Updated player '${payload.full_name}'.`);
      } else {
        if (form.create_user_account) {
          payload.create_user_account = true;
          payload.password = form.password || "Player@123";
        }
        await playersAPI.create(payload);
        addToast(`Registered player '${payload.full_name}'.`);
      }
      setModalOpen(false);
      loadPlayers();
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to save player."), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await playersAPI.delete(deleteTarget.id, false);
      addToast(`Deactivated player '${deleteTarget.full_name}'.`);
      setDeleteTarget(null);
      loadPlayers();
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to deactivate player."), "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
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
              placeholder="Search players by name, email, or city..."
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
            Register Player
          </button>
        )}
      </div>

      {/* Players Table */}
      {loading ? (
        <LoadingSpinner label="Loading players directory..." />
      ) : players.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No players found"
          description="No athletes match your current search or sport filter."
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="py-3.5 px-4">Player</th>
                  <th className="py-3.5 px-4">Contact</th>
                  <th className="py-3.5 px-4">City & Age</th>
                  <th className="py-3.5 px-4">Preferred Sport</th>
                  <th className="py-3.5 px-4">Activity</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {players.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.profile_image || `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(p.full_name)}`}
                          alt={p.full_name}
                          className="w-9 h-9 rounded-full object-cover border border-slate-200 bg-slate-100"
                        />
                        <div>
                          <p className="font-bold text-navy-900">{p.full_name}</p>
                          <p className="text-xs text-slate-500">Joined {p.registration_date}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-xs font-medium text-slate-700">{p.email}</p>
                      <p className="text-xs text-slate-500">{p.phone_number}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-slate-700">{p.city}</p>
                      <p className="text-xs text-slate-500">
                        {p.age} yrs • {p.gender}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-blue-700">
                      {p.preferred_sport_name || "Unassigned"}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {p.active_teams_count} team(s) • {p.matches_played} match(es)
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openProfile(p.id)}
                          className="p-2 rounded-lg text-slate-500 hover:text-navy-900 hover:bg-slate-100"
                          title="View Profile & History"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                              title="Edit Player"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(p)}
                              className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50"
                              title="Deactivate Player"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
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

      {/* Create/Edit Player Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.full_name}` : "Register New Player"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Full Name</label>
              <input
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Phone Number</label>
              <input
                required
                value={form.phone_number}
                onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
                placeholder="+91-9876543210"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Age</label>
              <input
                type="number"
                min={8}
                max={100}
                required
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Gender</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">City</label>
              <input
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Preferred Sport</label>
              <select
                value={form.preferred_sport_id}
                onChange={(e) => setForm({ ...form, preferred_sport_id: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">None</option>
                {sports.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="Suspended">Suspended</option>
              </select>
            </div>

            {!editing && (
              <div className="sm:col-span-2 bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
                <label className="flex items-center gap-2 text-xs font-bold text-navy-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.create_user_account}
                    onChange={(e) => setForm({ ...form, create_user_account: e.target.checked })}
                  />
                  Create SportsHub login account for this player
                </label>
                {form.create_user_account && (
                  <input
                    type="password"
                    minLength={6}
                    placeholder="Initial password (default: Player@123)"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                  />
                )}
              </div>
            )}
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
              {saving ? "Saving..." : editing ? "Save Changes" : "Register Player"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Player Profile & Participation History Modal */}
      <Modal
        isOpen={Boolean(detailPlayer)}
        onClose={() => setDetailPlayer(null)}
        title="Player Profile & Participation History"
        maxWidth="max-w-2xl"
      >
        {detailLoading || !detailPlayer?.full_name ? (
          <LoadingSpinner label="Loading player details..." />
        ) : (
          <div className="space-y-5">
            <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
              <img
                src={detailPlayer.profile_image || `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(detailPlayer.full_name)}`}
                alt={detailPlayer.full_name}
                className="w-16 h-16 rounded-2xl border border-slate-200"
              />
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-lg font-extrabold text-navy-900">{detailPlayer.full_name}</h4>
                  <StatusBadge status={detailPlayer.status} />
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {detailPlayer.email} • {detailPlayer.phone_number}
                </p>
                <p className="text-xs font-semibold text-blue-700 mt-1">
                  {detailPlayer.city} • {detailPlayer.age} yrs ({detailPlayer.gender}) • Preferred:{" "}
                  {detailPlayer.preferred_sport_name || "Any"}
                </p>
              </div>
            </div>

            <div>
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Team Participation
              </h5>
              {detailPlayer.teams?.length ? (
                <div className="space-y-2">
                  {detailPlayer.teams.map((t, i) => (
                    <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div>
                        <p className="text-sm font-bold text-navy-900">{t.team_name}</p>
                        <p className="text-xs text-slate-500">
                          {t.sport_name} • {t.role_in_team}
                        </p>
                      </div>
                      <StatusBadge status={t.is_active ? "Active" : "Inactive"} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">Not a member of any team yet.</p>
              )}
            </div>

            <div>
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Recent Match History
              </h5>
              {detailPlayer.recent_matches?.length ? (
                <div className="space-y-2">
                  {detailPlayer.recent_matches.map((m) => (
                    <div key={m.match_id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                      <div>
                        <p className="font-bold text-navy-900">
                          {m.team_a_name} vs {m.team_b_name}
                        </p>
                        <p className="text-slate-500">
                          {m.tournament_name} • {m.match_date}
                        </p>
                      </div>
                      <div className="text-right">
                        {m.status === "Completed" ? (
                          <p className="font-bold text-emerald-700">
                            {m.team_a_score} - {m.team_b_score} ({m.winner_name})
                          </p>
                        ) : (
                          <StatusBadge status={m.status} />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No match history available.</p>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeactivate}
        loading={deleting}
        title="Deactivate Player"
        message={`Deactivate '${deleteTarget?.full_name}'? They will be marked Inactive and removed from active team rosters.`}
        confirmLabel="Deactivate"
      />
    </div>
  );
}
