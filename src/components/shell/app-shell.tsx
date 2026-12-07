"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";

export type NavItem = { href: string; label: string; soon?: boolean };

export function AppShell({
  brand,
  brandHref,
  sections,
  user,
  logoutAction,
  banner,
  children,
}: {
  brand: string;
  brandHref: string;
  sections: { label?: string; items: NavItem[] }[];
  user: { name: string; role: string };
  logoutAction: () => Promise<void>;
  banner?: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const nav = (
    <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4 scrollbar-thin">
      {sections.map((section, i) => (
        <div key={i}>
          {section.label ? (
            <p className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{section.label}</p>
          ) : null}
          <ul className="space-y-1">
            {section.items.map((item) => {
              const active = pathname === item.href || (item.href !== brandHref && pathname.startsWith(item.href + "/"));
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors",
                      active ? "bg-brand-600 text-white" : "text-slate-300 hover:bg-white/10 hover:text-white",
                    )}
                  >
                    <span>{item.label}</span>
                    {item.soon ? (
                      <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] uppercase text-slate-300">Soon</span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const sidebarInner = (
    <div className="flex h-full flex-col bg-navy-900">
      <div className="flex h-16 items-center gap-2 border-b border-white/10 px-5">
        <Link href={brandHref} className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-600 text-sm font-bold text-white">
            SX
          </span>
          <span className="text-base font-semibold text-white">SentriX</span>
        </Link>
      </div>
      <p className="px-5 pt-3 text-[11px] uppercase tracking-wider text-slate-500">{brand}</p>
      {nav}
      <div className="border-t border-white/10 p-3">
        <div className="mb-2 px-2">
          <p className="truncate text-sm font-medium text-white">{user.name}</p>
          <p className="truncate text-xs text-slate-400">{user.role}</p>
        </div>
        <form action={logoutAction}>
          <button
            type="submit"
            className="w-full rounded-md px-3 py-2 text-left text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white"
          >
            Sign out
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="fixed inset-y-0 left-0 w-64">{sidebarInner}</div>
      </aside>

      {/* Mobile sidebar */}
      {open ? (
        <>
          <div className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden" onClick={() => setOpen(false)} aria-hidden />
          <aside className="fixed inset-y-0 left-0 z-50 w-64 lg:hidden">{sidebarInner}</aside>
        </>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        {banner ? (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm font-medium text-amber-900">
            {banner}
          </div>
        ) : null}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-slate-200 bg-white px-4 lg:px-8">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded-md border border-slate-300 p-2 text-slate-600 lg:hidden"
            aria-label="Open menu"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <div className="min-w-0 flex-1" />
          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium text-slate-900">{user.name}</p>
            <p className="text-xs text-slate-500">{user.role}</p>
          </div>
        </header>
        <main className="flex-1 px-4 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
