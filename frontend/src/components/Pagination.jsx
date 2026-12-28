import { ChevronLeft, ChevronRight } from "lucide-react";

export function Pagination({ page, totalPages, total, onPageChange }) {
  if (!totalPages || totalPages <= 1) {
    return total > 0 ? (
      <div className="inline-block bg-white/95 px-3.5 py-2 rounded-xl border border-blue-200/40 text-xs text-slate-600 font-medium shadow-sm">
        Showing {total} item(s)
      </div>
    ) : null;
  }

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white/95 px-4 py-3 rounded-xl border border-blue-200/40 shadow-sm">
      <p className="text-xs text-slate-500 font-medium">
        Page <span className="font-bold text-navy-900">{page}</span> of{" "}
        <span className="font-bold text-navy-900">{totalPages}</span> ({total} total records)
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
        >
          <ChevronLeft className="w-4 h-4" />
          Prev
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
        >
          Next
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
