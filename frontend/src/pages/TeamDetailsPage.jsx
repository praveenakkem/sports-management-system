import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Crown, Edit2, Trash2, UserPlus, UsersRound } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getErrorMessage, playersAPI, teamRequestsAPI, teamsAPI } from "../services/api";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Modal } from "../components/Modal";
import { LoadingSpinner, StatusBadge } from "../components/StatusBadge";

export function TeamDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin, isPlayer } = useAuth();
  const { addToast } = useToast();

  const [team, setTeam] = useState(null);
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [assignOpen, setAssignOpen] = useState(false);
  const [selectedPlayerId, setSelectedPlayerId] = useState("");
  const [roleInTeam, setRoleInTeam] = useState("Player");
  const [assigning, setAssigning] = useState(false);

  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  const [deleteTeamOpen, setDeleteTeamOpen] = useState(false);
  const [deletingTeam, setDeletingTeam] = useState(false);

  const [editTeamOpen, setEditTeamOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    max_capacity: 11,
    description: "",
    status: "Active",
  });
  const [updatingTeam, setUpdatingTeam] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await teamsAPI.get(id);
      setTeam(res.data);
      if (isAdmin) {
        const pRes = await playersAPI.list({ status: "Active", page: 1, page_size: 100 });
        setPlayers(pRes.data.items);
      }
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to load team details."), "error");
      navigate("/teams");
    } finally {
      setLoading(false);
    }
  }, [id, isAdmin, addToast, navigate]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleAssignPlayer = async (e) => {
    e.preventDefault();
    if (!selectedPlayerId) return;
    setAssigning(true);
    try {
      const res = await teamsAPI.addMember(team.id, {
        player_id: Number(selectedPlayerId),
        role_in_team: roleInTeam || "Player",
      });
      setTeam(res.data);
      setAssignOpen(false);
      setSelectedPlayerId("");
      addToast("Player assigned to squad.");
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to assign player."), "error");
    } finally {
      setAssigning(false);
    }
  };

  const handleAssignCaptain = async (playerId) => {
    try {
      const res = await teamsAPI.assignCaptain(team.id, playerId);
      setTeam(res.data);
      addToast("Team captain updated!");
    } catch (err) {
      addToast(getErrorMessage(err, "Unable to assign captain."), "error");
    }
  };

  const handleRemoveMember = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      const res = await teamsAPI.removeMember(team.id, removeTarget.player_id);
      setTeam(res.data);
      setRemoveTarget(null);
      addToast(`Removed ${removeTarget.full_name} from ${team.name}.`);
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to remove player."), "error");
    } finally {
      setRemoving(false);
    }
  };

  const handleUpdateTeam = async (e) => {
    e.preventDefault();
    setUpdatingTeam(true);
    try {
      await teamsAPI.update(team.id, {
        name: editForm.name,
        max_capacity: Number(editForm.max_capacity),
        description: editForm.description,
        status: editForm.status,
      });
      await loadDetail();
      setEditTeamOpen(false);
      addToast("Team updated successfully!");
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to update team."), "error");
    } finally {
      setUpdatingTeam(false);
    }
  };

  const handleDeleteTeam = async () => {
    setDeletingTeam(true);
    try {
      await teamsAPI.delete(team.id);
      addToast(`Deleted team '${team.name}'.`);
      navigate("/teams");
    } catch (err) {
      addToast(getErrorMessage(err, "Unable to delete team."), "error");
    } finally {
      setDeletingTeam(false);
    }
  };

  const handleQuickRequestJoin = async () => {
    try {
      await teamRequestsAPI.create({
        team_id: team.id,
        message: `Requesting to join ${team.name} squad.`,
      });
      addToast(`Join request sent to ${team.name}!`);
    } catch (err) {
      addToast(getErrorMessage(err, "Could not send request."), "error");
    }
  };

  if (loading || !team) {
    return <LoadingSpinner label="Loading squad roster..." />;
  }

  const memberIds = new Set(team.members.map((m) => m.player_id));
  const availablePlayers = players.filter((p) => !memberIds.has(p.id));
  const pct = Math.min(100, Math.round((team.current_player_count / Math.max(1, team.max_capacity)) * 100));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/teams"
          className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Teams
        </Link>

        <div className="flex items-center gap-2.5">
          {isPlayer && team.available_slots > 0 && team.status === "Active" && (
            <button
              type="button"
              onClick={handleQuickRequestJoin}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold shadow-sm transition"
            >
              <UserPlus className="w-4 h-4" />
              Request to Join
            </button>
          )}
          {isAdmin && (
            <>
              <button
                type="button"
                disabled={team.available_slots === 0}
                onClick={() => {
                  setSelectedPlayerId(availablePlayers[0]?.id || "");
                  setAssignOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm disabled:opacity-50 transition"
              >
                <UserPlus className="w-4 h-4" />
                Assign Player
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditForm({
                    name: team.name,
                    max_capacity: team.max_capacity,
                    description: team.description || "",
                    status: team.status,
                  });
                  setEditTeamOpen(true);
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold transition"
              >
                <Edit2 className="w-4 h-4" />
                Edit Team
              </button>
              <button
                type="button"
                onClick={() => setDeleteTeamOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-sm font-bold border border-red-200 transition"
              >
                <Trash2 className="w-4 h-4" />
                Delete Team
              </button>
            </>
          )}
        </div>
      </div>

      {/* Team Overview Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-orange-600">
                {team.sport_name}
              </span>
              <StatusBadge status={team.completion_status} />
              <StatusBadge status={team.status} />
            </div>
            <h2 className="text-2xl font-extrabold text-navy-900 mt-1">{team.name}</h2>
            <p className="text-sm text-slate-600 mt-1">
              {team.description || "Registered competitive squad."}
            </p>
          </div>

          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 min-w-[240px]">
            <div className="flex items-center justify-between text-xs font-bold mb-1.5">
              <span className="text-navy-900">{team.capacity_display}</span>
              <span className="text-blue-600">{team.available_slots} slots left</span>
            </div>
            <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${pct >= 100 ? "bg-orange-500" : "bg-blue-600"}`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Captain: <strong className="text-navy-900">{team.captain_name || "Unassigned"}</strong>
            </p>
          </div>
        </div>
      </div>

      {/* Squad Roster */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UsersRound className="w-5 h-5 text-blue-600" />
            <h3 className="text-base font-bold text-navy-900">Active Squad Roster ({team.members.length})</h3>
          </div>
        </div>

        {team.members.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No players assigned to this team yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="py-3 px-4">Player</th>
                  <th className="py-3 px-4">Role in Team</th>
                  <th className="py-3 px-4">City</th>
                  <th className="py-3 px-4">Contact</th>
                  {isAdmin && <th className="py-3 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {team.members.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <span className="font-bold text-navy-900">{m.full_name}</span>
                        {m.is_captain && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-orange-100 text-orange-700 border border-orange-200">
                            <Crown className="w-3 h-3" />
                            Captain
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-700">{m.role_in_team}</td>
                    <td className="py-3.5 px-4 text-slate-600">{m.city}</td>
                    <td className="py-3.5 px-4 text-xs text-slate-500">
                      {m.email} • {m.phone_number}
                    </td>
                    {isAdmin && (
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          {!m.is_captain && (
                            <button
                              type="button"
                              onClick={() => handleAssignCaptain(m.player_id)}
                              className="px-2.5 py-1 rounded-lg text-xs font-bold text-orange-600 bg-orange-50 hover:bg-orange-100 border border-orange-200"
                            >
                              Make Captain
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setRemoveTarget(m)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50"
                            title="Remove from team"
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
        )}
      </div>

      {/* Assign Player Modal */}
      <Modal
        isOpen={assignOpen}
        onClose={() => setAssignOpen(false)}
        title={`Assign Player to ${team.name}`}
        subtitle={`${team.available_slots} slot(s) remaining (${team.capacity_display})`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAssignPlayer} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Select Player</label>
            <select
              required
              value={selectedPlayerId}
              onChange={(e) => setSelectedPlayerId(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Choose player...</option>
              {availablePlayers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name} ({p.city} - {p.preferred_sport_name || "Any"})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Role in Team</label>
            <input
              required
              value={roleInTeam}
              onChange={(e) => setRoleInTeam(e.target.value)}
              placeholder="e.g. Striker, Bowler, Captain"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setAssignOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={assigning}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
            >
              {assigning ? "Assigning..." : "Assign Player"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Team Modal */}
      <Modal
        isOpen={editTeamOpen}
        onClose={() => setEditTeamOpen(false)}
        title={`Edit ${team.name}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleUpdateTeam} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Team Name</label>
            <input
              required
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Max Capacity</label>
              <input
                type="number"
                min={1}
                required
                value={editForm.max_capacity}
                onChange={(e) => setEditForm({ ...editForm, max_capacity: e.target.value })}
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
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Description</label>
            <textarea
              rows={3}
              value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditTeamOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updatingTeam}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
            >
              {updatingTeam ? "Saving..." : "Save Team"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleRemoveMember}
        loading={removing}
        title="Remove Team Member"
        message={`Remove '${removeTarget?.full_name}' from '${team.name}'?`}
        confirmLabel="Remove Player"
      />

      <ConfirmDialog
        isOpen={deleteTeamOpen}
        onClose={() => setDeleteTeamOpen(false)}
        onConfirm={handleDeleteTeam}
        loading={deletingTeam}
        title="Delete Team"
        message={`Are you sure you want to delete '${team.name}'?`}
        confirmLabel="Delete Team"
      />
    </div>
  );
}
