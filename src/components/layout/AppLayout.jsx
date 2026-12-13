import { Link, NavLink } from 'react-router-dom';

export function AppLayout({ children }) {
  const navLinkClass = ({ isActive }) =>
    `rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
      isActive ? 'bg-forest text-white' : 'text-ink-muted hover:bg-mint/60 hover:text-forest'
    }`;

  return (
    <div
      className="flex min-h-screen flex-col text-ink"
      style={{
        background:
          'radial-gradient(circle at 15% 12%, rgba(37, 211, 102, 0.16), transparent 42%), radial-gradient(circle at 85% 82%, rgba(18, 140, 94, 0.18), transparent 48%), linear-gradient(160deg, #E8F7EF 0%, #DCF3E6 52%, #CBEAD8 100%)',
      }}
    >
      <header className="sticky top-0 z-30 border-b border-line-subtle bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            to="/"
            className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-forest"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-forest text-sm font-bold text-mint">
              W
            </span>
            <span>WhatsAppWrap</span>
          </Link>

          <nav className="flex items-center gap-2">
            <NavLink to="/import" className={navLinkClass}>
              Create Wrapped
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="flex flex-1 flex-col">{children}</main>

      <footer className="border-t border-line-subtle bg-surface/85 py-6 text-sm font-medium text-ink-muted backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-center px-4 sm:px-6">
          <p className="text-center text-sm sm:text-base">
            Made with ❤️ by{' '}
            <a
              href="https://github.com/Siddarthva"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-forest underline underline-offset-4 transition-colors hover:text-wa-green"
            >
              Siddarth
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
