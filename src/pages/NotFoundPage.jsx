import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center">
      <div className="font-display text-xs font-bold uppercase tracking-widest text-wa-green">
        404
      </div>
      <h1 className="mt-2 font-display text-3xl font-bold text-ink">Page not found</h1>
      <p className="mt-2 text-sm text-ink-muted">
        The route you requested does not exist in WhatsAppWrap.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex rounded-full bg-forest px-6 py-3 text-sm font-bold text-mint"
      >
        Back to Home
      </Link>
    </div>
  );
}
