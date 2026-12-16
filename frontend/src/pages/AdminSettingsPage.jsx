import { useEffect, useState } from "react";
import { Save, Settings } from "lucide-react";
import { useToast } from "../context/ToastContext";
import { getErrorMessage, settingsAPI } from "../services/api";
import { LoadingSpinner } from "../components/StatusBadge";

export function AdminSettingsPage() {
  const { addToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    default_win_points: 3,
    default_draw_points: 1,
    default_loss_points: 0,
    allow_player_registration: true,
    max_pending_requests_per_player: 5,
  });

  useEffect(() => {
    async function load() {
      try {
        const res = await settingsAPI.get();
        const map = {};
        for (const item of res.data) {
          map[item.setting_key] = item.setting_value;
        }
        setForm({
          default_win_points: Number(map.default_win_points ?? 3),
          default_draw_points: Number(map.default_draw_points ?? 1),
          default_loss_points: Number(map.default_loss_points ?? 0),
          allow_player_registration: (map.allow_player_registration ?? "true") === "true",
          max_pending_requests_per_player: Number(map.max_pending_requests_per_player ?? 5),
        });
      } catch (err) {
        addToast(getErrorMessage(err, "Failed to load settings."), "error");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [addToast]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await settingsAPI.update({
        default_win_points: Number(form.default_win_points),
        default_draw_points: Number(form.default_draw_points),
        default_loss_points: Number(form.default_loss_points),
        allow_player_registration: Boolean(form.allow_player_registration),
        max_pending_requests_per_player: Number(form.max_pending_requests_per_player),
      });
      addToast("System settings saved to MySQL database!");
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to update settings."), "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading admin configuration..." />;
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-navy-900">Global SportsHub Settings</h3>
            <p className="text-xs text-slate-500">
              Configure default tournament scoring rules and player onboarding policies.
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Default Win Points
              </label>
              <input
                type="number"
                min={0}
                max={20}
                value={form.default_win_points}
                onChange={(e) => setForm({ ...form, default_win_points: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Default Draw Points
              </label>
              <input
                type="number"
                min={0}
                max={20}
                value={form.default_draw_points}
                onChange={(e) => setForm({ ...form, default_draw_points: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Default Loss Points
              </label>
              <input
                type="number"
                min={0}
                max={20}
                value={form.default_loss_points}
                onChange={(e) => setForm({ ...form, default_loss_points: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Max Pending Join Requests Per Player
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={form.max_pending_requests_per_player}
              onChange={(e) =>
                setForm({ ...form, max_pending_requests_per_player: e.target.value })
              }
              className="w-full max-w-xs px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <label className="flex items-center justify-between cursor-pointer">
              <div>
                <p className="text-sm font-bold text-navy-900">Allow Public Player Self-Registration</p>
                <p className="text-xs text-slate-500">
                  When disabled, only administrators can create new player accounts.
                </p>
              </div>
              <input
                type="checkbox"
                checked={form.allow_player_registration}
                onChange={(e) =>
                  setForm({ ...form, allow_player_registration: e.target.checked })
                }
                className="w-5 h-5 accent-blue-600"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-navy-900 to-blue-700 hover:from-navy-800 hover:to-blue-600 text-white text-sm font-bold shadow-sm disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving Settings..." : "Save Configuration"}
          </button>
        </form>
      </div>
    </div>
  );
}
