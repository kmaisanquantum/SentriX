"use client";

import Link from "next/link";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const forbidden = error.name === "ForbiddenError" || /permission/i.test(error.message);
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="text-4xl font-bold text-slate-900">{forbidden ? "403" : "Error"}</p>
        <h1 className="mt-2 text-lg font-semibold text-slate-900">
          {forbidden ? "Access denied" : "Something went wrong"}
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          {forbidden ? "You do not have permission to view this page." : error.message || "An unexpected error occurred."}
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <button
            onClick={reset}
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-500"
          >
            Try again
          </button>
          <Link href="/" className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
