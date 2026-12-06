import Link from "next/link";
import { cn } from "@/lib/utils";

export function Pagination({
  page,
  totalPages,
  basePath,
  query = {},
}: {
  page: number;
  totalPages: number;
  basePath: string;
  query?: Record<string, string | undefined>;
}) {
  if (totalPages <= 1) return null;

  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) if (v) sp.set(k, v);
    sp.set("page", String(p));
    return `${basePath}?${sp.toString()}`;
  };

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1,
  );

  return (
    <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 text-sm">
      <span className="text-slate-500">
        Page {page} of {totalPages}
      </span>
      <div className="flex items-center gap-1">
        <Link
          href={href(Math.max(1, page - 1))}
          aria-disabled={page <= 1}
          className={cn(
            "rounded-md border border-slate-300 px-2 py-1",
            page <= 1 ? "pointer-events-none opacity-40" : "hover:bg-slate-50",
          )}
        >
          Prev
        </Link>
        {pages.map((p, i) => (
          <span key={p} className="flex items-center">
            {i > 0 && p - pages[i - 1]! > 1 ? <span className="px-1 text-slate-400">…</span> : null}
            <Link
              href={href(p)}
              className={cn(
                "rounded-md border px-2.5 py-1",
                p === page ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 hover:bg-slate-50",
              )}
            >
              {p}
            </Link>
          </span>
        ))}
        <Link
          href={href(Math.min(totalPages, page + 1))}
          aria-disabled={page >= totalPages}
          className={cn(
            "rounded-md border border-slate-300 px-2 py-1",
            page >= totalPages ? "pointer-events-none opacity-40" : "hover:bg-slate-50",
          )}
        >
          Next
        </Link>
      </div>
    </div>
  );
}

export function paginate(searchParams: { page?: string }) {
  const page = Math.max(1, Number.parseInt(searchParams.page ?? "1", 10) || 1);
  const perPage = 20;
  return { page, perPage, skip: (page - 1) * perPage, take: perPage };
}
