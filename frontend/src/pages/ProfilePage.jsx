import { useEffect, useState } from "react";
import { KeyRound, Save, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { authAPI, getErrorMessage, playersAPI, sportsAPI } from "../services/api";
import { LoadingSpinner, StatusBadge } from "../components/StatusBadge";

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { addToast } = useToast();

  const [player, setPlayer] = useState(null);
  const [sports, setSports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    full_name: "",
    phone_number: "",
    age: 22,
    gender: "Male",
    city: "",
    preferred_sport_id: "",
  });

  const [pwForm, setPwForm] = useState({ current_password: "", new_password: "" });
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const sRes = await sportsAPI.list({ page: 1, page_size: 100 });
        setSports(sRes.data.items);
        if (user?.player_id) {
          const pRes = await playersAPI.get(user.player_id);
          setPlayer(pRes.data);
          setForm({
            full_name: pRes.data.full_name,
            phone_number: pRes.data.phone_number,
            age: pRes.data.age,
            gender: pRes.data.gender,
            city: pRes.data.city,
            preferred_sport_id: pRes.data.preferred_sport_id || "",
          });
        }
      } catch (err) {
        addToast(getErrorMessage(err, "Failed to load profile."), "error");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [user?.player_id, addToast]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!player) return;
    setSaving(true);
    try {
      await playersAPI.update(player.id, {
        ...form,
        age: Number(form.age),
        preferred_sport_id: form.preferred_sport_id ? Number(form.preferred_sport_id) : null,
      });
      await refreshUser();
      const updated = await playersAPI.get(player.id);
      setPlayer(updated.data);
      addToast("Profile updated successfully!");
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to update profile."), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwSaving(true);
    try {
      await authAPI.changePassword(pwForm);
      addToast("Password changed successfully!");
      setPwForm({ current_password: "", new_password: "" });
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to change password."), "error");
    } finally {
      setPwSaving(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading your profile..." />;
  }

  return (
    <div className="space-y-6">
      {/* Account Summary */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-navy-900 to-blue-600 text-white flex items-center justify-center text-xl font-extrabold">
            {user?.full_name?.charAt(0)?.toUpperCase() || <User />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-extrabold text-navy-900">{user?.full_name}</h2>
              <StatusBadge status={user?.role} />
            </div>
            <p className="text-sm text-slate-500">{user?.email}</p>
          </div>
        </div>
        {player && (
          <div className="text-xs text-slate-500 font-medium">
            Registered since <strong className="text-navy-900">{player.registration_date}</strong>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Editable Player Profile */}
        <div className="lg:col-span-2 space-y-6">
          {player ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h3 className="text-base font-bold text-navy-900 mb-4">Personal Details</h3>
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Full Name</label>
                    <input
                      required
                      value={form.full_name}
                      onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Phone Number</label>
                    <input
                      required
                      value={form.phone_number}
                      onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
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
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {saving ? "Saving..." : "Save Profile"}
                </button>
              </form>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h3 className="text-base font-bold text-navy-900">Administrator Account</h3>
              <p className="text-sm text-slate-500 mt-1">
                Signed in with full administrative privileges across all SportsHub modules.
              </p>
            </div>
          )}

          {/* Participation History */}
          {player && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <h3 className="text-base font-bold text-navy-900">Participation History</h3>
              <div>
                <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">My Teams</h4>
                {player.teams.length ? (
                  <div className="space-y-2">
                    {player.teams.map((t, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200"
                      >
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
                  <p className="text-xs text-slate-500">No team memberships yet.</p>
                )}
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Match Participation</h4>
                {player.recent_matches.length ? (
                  <div className="space-y-2">
                    {player.recent_matches.map((m) => (
                      <div
                        key={m.match_id}
                        className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                      >
                        <div>
                          <p className="font-bold text-navy-900">
                            {m.team_a_name} vs {m.team_b_name}
                          </p>
                          <p className="text-slate-500">
                            {m.tournament_name} • {m.match_date}
                          </p>
                        </div>
                        <StatusBadge status={m.status} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">No match participation recorded yet.</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Security / Change Password */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm h-fit">
          <div className="flex items-center gap-2 mb-4">
            <KeyRound className="w-5 h-5 text-orange-500" />
            <h3 className="text-base font-bold text-navy-900">Change Password</h3>
          </div>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Current Password
              </label>
              <input
                type="password"
                required
                value={pwForm.current_password}
                onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={pwForm.new_password}
                onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={pwSaving}
              className="w-full py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-bold disabled:opacity-50"
            >
              {pwSaving ? "Updating..." : "Update Password"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
