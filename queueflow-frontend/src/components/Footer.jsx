import { Link } from 'react-router-dom';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-900">QueueFlow</span>
          <span className="text-slate-300">|</span>
          <span>Live queues &amp; simple booking</span>
        </div>

        <nav className="flex items-center gap-6">
          <Link to="/" className="transition hover:text-slate-900">
            Explore Centres
          </Link>
          <Link to="/login" className="transition hover:text-slate-900">
            Partner Login
          </Link>
        </nav>

        <p className="text-xs text-slate-400">&copy; {currentYear} QueueFlow</p>
      </div>
    </footer>
  );
}
