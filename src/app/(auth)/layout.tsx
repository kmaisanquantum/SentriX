import { getPlatformSettings } from "@/lib/platform";

// Settings are read from the database, so auth pages must render per request rather than at build time.
export const dynamic = "force-dynamic";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const settings = await getPlatformSettings();

  return (
    <div className="flex min-h-screen flex-col bg-slate-100">
      {settings.maintenanceMode ? (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm font-medium text-amber-900">
          Maintenance mode is active. Some features may be temporarily unavailable.
        </div>
      ) : null}
      <header className="flex h-16 items-center px-6">
        <a href="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-600 text-sm font-bold text-white">
            SX
          </span>
          <span className="text-base font-semibold text-slate-900">SentriX</span>
        </a>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 py-8">
        <div className="w-full max-w-2xl">{children}</div>
      </main>
      <footer className="px-6 py-6 text-center text-xs text-slate-400">
        One Platform. Complete Security Visibility.
      </footer>
    </div>
  );
}
