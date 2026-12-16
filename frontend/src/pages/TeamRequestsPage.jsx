import { useCallback, useEffect, useState } from "react";
import { Check, ClipboardList, Plus, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getErrorMessage, teamRequestsAPI, teamsAPI } from "../services/api";
import { Modal } from "../components/Modal";
import { Pagination } from "../components/Pagination";
import { EmptyState, LoadingSpinner, StatusBadge } from "../components/StatusBadge";

export function TeamRequestsPage() {
  const { isAdmin, isPlayer } = useAuth();
  const { addToast } = useToast();

  const [requests, setRequests] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, total_pages: 1 });

  const [newOpen, setNewOpen] = useState(false);
  const [selectedTeamId, setSelectedTeamId] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const [reqRes, teamsRes] = await Promise.all([
        teamRequestsAPI.list({
          status: statusFilter !== "All" ? statusFilter : undefined,
          page,
          page_size: 10,
        }),
        isPlayer ? teamsAPI.list({ status: "Active", page: 1, page_size: 100 }) : Promise.resolve(null),
      ]);
      setRequests(reqRes.data.items);
      setMeta({ total: reqRes.data.total, total_pages: reqRes.data.total_pages });
      if (teamsRes) {
        setTeams(teamsRes.data.items.filter((t) => t.available_slots > 0));
      }
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to load team requests."), "error");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page, isPlayer, addToast]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleApprove = async (reqId) => {
    try {
      await teamRequestsAPI.approve(reqId);
      addToast("Team join request approved and player added to squad!");
      loadRequests();
    } catch (err) {
      addToast(getErrorMessage(err, "Unable to approve request."), "error");
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    try {
      await teamRequestsAPI.reject(rejectTarget.id, { rejection_reason: rejectReason });
      addToast("Team join request rejected.");
      setRejectTarget(null);
      setRejectReason("");
      loadRequests();
    } catch (err) {
      addToast(getErrorMessage(err, "Unable to reject request."), "error");
    }
  };

  const handleCreateRequest = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await teamRequestsAPI.create({
        team_id: Number(selectedTeamId),
        message,
      });
      addToast("Team join request submitted!");
      setNewOpen(false);
      setMessage("");
      loadRequests();
    } catch (err) {
      addToast(getErrorMessage(err, "Failed to submit join request."), "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {["All", "Pending", "Approved", "Rejected"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                statusFilter === st
                  ? "bg-navy-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {isPlayer && (
          <button
            type="button"
            onClick={() => {
              setSelectedTeamId(teams[0]?.id || "");
              setNewOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            New Join Request
          </button>
        )}
      </div>

      {loading ? (
        <LoadingSpinner label="Loading team requests..." />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No team requests found"
          description={
            isAdmin
              ? "Incoming player team membership requests will appear here."
              : "You have not submitted any team join requests yet."
          }
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="py-3.5 px-4">Player</th>
                  <th className="py-3.5 px-4">Target Team</th>
                  <th className="py-3.5 px-4">Team Capacity</th>
                  <th className="py-3.5 px-4">Message</th>
                  <th className="py-3.5 px-4">Status</th>
                  {isAdmin && <th className="py-3.5 px-4 text-right">Review</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-navy-900">{r.player_name}</p>
                      <p className="text-xs text-slate-500">
                        {r.player_city} • {r.player_email}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-navy-900">{r.team_name}</p>
                      <p className="text-xs text-orange-600 font-semibold">{r.sport_name}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-slate-700">
                      {r.team_capacity_display}{" "}
                      <span className="text-slate-400">({r.team_available_slots} open)</span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs">
                      <p className="line-clamp-2">{r.message || "—"}</p>
                      {r.rejection_reason && (
                        <p className="text-red-600 mt-0.5">Reason: {r.rejection_reason}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={r.status} />
                    </td>
                    {isAdmin && (
                      <td className="py-3.5 px-4 text-right">
                        {r.status === "Pending" ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleApprove(r.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectTarget(r);
                                setRejectReason("");
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200"
                            >
                              <X className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Reviewed</span>
                        )}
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

      {/* New Join Request Modal (Player) */}
      <Modal
        isOpen={newOpen}
        onClose={() => setNewOpen(false)}
        title="Request to Join a Team"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateRequest} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Select Team</label>
            <select
              required
              value={selectedTeamId}
              onChange={(e) => setSelectedTeamId(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Choose an open team...</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.sport_name}) — {t.available_slots} slots open
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Message</label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Share your skills or preferred position..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setNewOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-orange-500 hover:bg-orange-600 disabled:opacity-50"
            >
              {submitting ? "Submitting..." : "Submit Request"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reject Reason Modal (Admin) */}
      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject Request from ${rejectTarget?.player_name || ""}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleReject} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Reason (Optional)
            </label>
            <input
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Position currently filled"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700"
            >
              Reject Request
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
