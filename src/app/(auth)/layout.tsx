export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-100">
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
