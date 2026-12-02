import { Loader2 } from 'lucide-react';

export default function LoadingSpinner({ label = 'Loading...', fullScreen = false }) {
  const wrapperClass = fullScreen
    ? 'flex min-h-[60vh] flex-col items-center justify-center gap-3'
    : 'flex items-center justify-center gap-2 py-8';

  return (
    <div className={wrapperClass}>
      <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      <span className="text-sm font-medium text-slate-600">{label}</span>
    </div>
  );
}
