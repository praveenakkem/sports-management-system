import { useCallback, useEffect, useState } from "react";
import { Activity, Edit2, Plus, Search, Trash2, Users } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useDebounce } from "../hooks/useDebounce";
import { getErrorMessage, sportsAPI } from "../services/api";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Modal } from "../components/Modal";
import { Pagination } from "../components/Pagination";
import { EmptyState, LoadingSpinner, StatusBadge } from "../components/StatusBadge";

const EMPTY_FORM = {
  name: "",
  description: "",
  category: "Outdoor Team",
  players_required_per_team: 11,
  max_players_allowed: 15,
  sport_type: "Team",
  status: "Active",
};

export function SportsPage() {
  const { isAdmin } = useAuth();
  const { addToast } = useToast();

  const [sports, setSports] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search);
  const [category, setCategory] = useState("All");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, total_pages: 1 });

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchSports = useCallback(async () => {
    setLoading(true);
    try {
      const [listRes, catRes] = await Promise.all([
        sportsAPI.list({
          search: debouncedSearch || undefined,
          category: category !== "All" ? category : undefined,
          page,
          page_size: 9,
        }),
        sportsAPI.categories(),
      ]);
      setSports(listRes.data.items);
      setMeta({ total: listRes.data.total, total_pages: listRes.data.total_pages });
      setCategories(catRes.data);
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to load sports."), "error");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, category, page, addToast]);

  useEffect(() => {
    fetchSports();
  }, [fetchSports]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (sport) => {
    setEditing(sport);
    setForm({
      name: sport.name,
      description: sport.description || "",
      category: sport.category,
      players_required_per_team: sport.players_required_per_team,
      max_players_allowed: sport.max_players_allowed,
      sport_type: sport.sport_type,
      status: sport.status,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        players_required_per_team: Number(form.players_required_per_team),
        max_players_allowed: Number(form.max_players_allowed),
      };
      if (editing) {
        await sportsAPI.update(editing.id, payload);
        addToast(`Updated sport '${payload.name}'.`);
      } else {
        await sportsAPI.create(payload);
        addToast(`Added sport '${payload.name}'.`);
      }
      setModalOpen(false);
      fetchSports();
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to save sport."), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await sportsAPI.delete(deleteTarget.id);
      addToast(`Deleted sport '${deleteTarget.name}'.`);
      setDeleteTarget(null);
      fetchSports();
    } catch (err) {
      addToast(getErrorMessage(err, "Unable to delete sport."), "error");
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
              placeholder="Search sports by name or category..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
          >
            <option value="All">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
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
            Add Sport
          </button>
        )}
      </div>

      {/* Content */}
      {loading ? (
        <LoadingSpinner label="Loading sports catalog..." />
      ) : sports.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No sports found"
          description="Try clearing your search filters or add a new sport discipline."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {sports.map((sport) => (
              <div
                key={sport.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-orange-600">
                        {sport.category} • {sport.sport_type}
                      </span>
                      <h3 className="text-lg font-extrabold text-navy-900 mt-1">{sport.name}</h3>
                    </div>
                    <StatusBadge status={sport.status} />
                  </div>

                  <p className="text-sm text-slate-600 mt-2.5 line-clamp-2">
                    {sport.description || "No description provided."}
                  </p>

                  <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-slate-100">
                    <div className="bg-slate-50 rounded-xl p-2.5">
                      <p className="text-[11px] font-bold uppercase text-slate-400">Required / Team</p>
                      <p className="text-base font-extrabold text-navy-900 mt-0.5 flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-blue-600" />
                        {sport.players_required_per_team}
                      </p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-2.5">
                      <p className="text-[11px] font-bold uppercase text-slate-400">Max Allowed</p>
                      <p className="text-base font-extrabold text-navy-900 mt-0.5">
                        {sport.max_players_allowed} Players
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100">
                  <span className="text-xs font-semibold text-slate-500">
                    {sport.teams_count} Teams • {sport.players_count} Players
                  </span>
                  {isAdmin && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(sport)}
                        className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition"
                        title="Edit Sport"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(sport)}
                        className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition"
                        title="Delete Sport"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <Pagination
            page={page}
            totalPages={meta.total_pages}
            total={meta.total}
            onPageChange={setPage}
          />
        </>
      )}

      {/* Add / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : "Add New Sport"}
        subtitle="Configure sport category and team player limits."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Sport Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Cricket"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Category</label>
              <input
                required
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="e.g. Outdoor Team"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Sport Type</label>
              <select
                value={form.sport_type}
                onChange={(e) => setForm({ ...form, sport_type: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="Team">Team</option>
                <option value="Individual">Individual</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Players Required / Team
              </label>
              <input
                type="number"
                min={1}
                max={50}
                required
                value={form.players_required_per_team}
                onChange={(e) =>
                  setForm({ ...form, players_required_per_team: e.target.value })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Max Players Allowed
              </label>
              <input
                type="number"
                min={1}
                max={100}
                required
                value={form.max_players_allowed}
                onChange={(e) => setForm({ ...form, max_players_allowed: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Description</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Rules, format, and player requirements..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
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
              {saving ? "Saving..." : editing ? "Update Sport" : "Create Sport"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Sport"
        message={`Are you sure you want to delete '${deleteTarget?.name}'? This action cannot be undone.`}
        confirmLabel="Delete Sport"
      />
    </div>
  );
}
