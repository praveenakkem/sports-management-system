import { Loader2 } from "lucide-react";

const BADGE_MAP = {
  Active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Registered: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Registration Open": "bg-blue-50 text-blue-700 border-blue-200",
  Ongoing: "bg-orange-50 text-orange-700 border-orange-200",
  Scheduled: "bg-blue-50 text-blue-700 border-blue-200",
  Upcoming: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Pending: "bg-amber-50 text-amber-700 border-amber-200",
  Recruiting: "bg-blue-50 text-blue-700 border-blue-200",
  Open: "bg-slate-100 text-slate-700 border-slate-200",
  Full: "bg-orange-50 text-orange-700 border-orange-200",
  Inactive: "bg-slate-100 text-slate-600 border-slate-200",
  Suspended: "bg-red-50 text-red-700 border-red-200",
  Rejected: "bg-red-50 text-red-700 border-red-200",
  Cancelled: "bg-red-50 text-red-700 border-red-200",
  Withdrawn: "bg-slate-100 text-slate-600 border-slate-200",
  ADMIN: "bg-orange-500/15 text-orange-500 border-orange-500/30",
  PLAYER: "bg-blue-500/15 text-blue-500 border-blue-500/30",
};

export function StatusBadge({ status }) {
  const style = BADGE_MAP[status] || "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${style}`}>
      {status}
    </span>
  );
}

export function LoadingSpinner({ label = "Loading data..." }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 bg-white/95 rounded-2xl border border-blue-200/40 text-slate-600 shadow-sm">
      <Loader2 className="w-8 h-8 animate-spin text-[#0066ff] mb-3" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 bg-white rounded-2xl border border-dashed border-slate-300">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-4">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <h3 className="text-base font-bold text-navy-900">{title}</h3>
      {description && <p className="text-sm text-slate-500 mt-1 max-w-md">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
