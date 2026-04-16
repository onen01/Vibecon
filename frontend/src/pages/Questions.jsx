import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function Questions() {
  const { state } = useLocation();
  const navigate  = useNavigate();

  const { chapter, subject, masteryLevel, mode } = state || {};

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      {/* top bar */}
      <div className="flex items-center gap-3 px-5 pt-5 pb-4 border-b border-stone-150 bg-white">
        <button
          onClick={() => navigate('/today')}
          className="text-ink-muted hover:text-ink transition-colors"
        >
          <ArrowLeft size={20} />
        </button>
        <div>
          <p className="text-sm font-sans font-semibold text-ink">{chapter || '—'}</p>
          <p className="text-xs font-sans text-ink-muted">{subject} &bull; {mode === 'fast' ? 'Quick check' : '5 questions'}</p>
        </div>
      </div>

      {/* placeholder */}
      <div className="flex-1 flex items-center justify-center px-6">
        <div className="text-center max-w-xs">
          <p className="text-3xl mb-4">🧠</p>
          <h2 className="font-serif text-ink text-xl mb-2">Questions coming soon</h2>
          <p className="text-sm font-sans text-ink-muted leading-relaxed mb-6">
            AI-generated MCQs for <strong>{chapter}</strong> will appear here.
          </p>
          <button
            onClick={() => navigate('/today')}
            className="px-6 py-3 rounded-full text-white text-sm font-sans font-medium"
            style={{ backgroundColor: '#C85A32' }}
          >
            Back to Today
          </button>
        </div>
      </div>
    </div>
  );
}
