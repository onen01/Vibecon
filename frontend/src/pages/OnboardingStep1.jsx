import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Loader2 } from 'lucide-react';

const TOMORROW = (() => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
})();

const MAX_DATE = (() => {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 3);
  return d.toISOString().split('T')[0];
})();

export default function OnboardingStep1() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [examDate, setExamDate] = useState('');
  const [hours, setHours] = useState(4);
  const [coaching, setCoaching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState('');

  // Pre-fill name from profile
  useEffect(() => {
    if (!user) return;
    supabase
      .from('profiles')
      .select('name, exam_date, hours_per_day, in_coaching')
      .eq('id', user.id)
      .single()
      .then(({ data }) => {
        if (data?.name) setName(data.name);
        if (data?.exam_date) setExamDate(data.exam_date);
        if (data?.hours_per_day) setHours(data.hours_per_day);
        if (data?.in_coaching !== null && data?.in_coaching !== undefined) setCoaching(data.in_coaching);
        setFetching(false);
      });
  }, [user]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    const { error: updateError } = await supabase
      .from('profiles')
      .update({ name, exam_date: examDate, hours_per_day: hours, in_coaching: coaching })
      .eq('id', user.id);

    if (updateError) {
      setError('Failed to save. Please try again.');
      setSubmitting(false);
      return;
    }

    navigate('/onboarding/step2');
  }

  if (fetching) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="w-6 h-6 rounded-full border-2 border-brand-400 border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center px-6 py-12">
      <div className="w-full" style={{ maxWidth: 440 }}>

        {/* Progress dots */}
        <div className="flex flex-col items-center mb-8">
          <div className="flex gap-2.5 mb-2">
            {[0, 1, 2].map(i => (
              <div
                key={i}
                className={`w-2.5 h-2.5 rounded-full ${i === 0 ? 'bg-brand-400' : 'bg-gray-200'}`}
              />
            ))}
          </div>
          <p className="text-xs font-sans text-ink-muted">Step 1 of 3</p>
        </div>

        {/* Heading */}
        <div className="mb-8 text-center">
          <h1 className="font-serif text-ink tracking-tight mb-1.5" style={{ fontSize: 24 }}>
            Let's build your plan
          </h1>
          <p className="text-sm font-sans text-ink-muted">
            Tell us about your JEE preparation
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5" data-testid="onboarding-step1-form">

          {/* Full Name */}
          <div>
            <label className="block text-sm font-sans font-medium text-ink mb-1.5">
              Full name
            </label>
            <input
              data-testid="field-name"
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Enter your name"
              required
              className="w-full bg-white border border-stone-150 rounded-xl px-4 py-3 font-sans text-sm text-ink placeholder:text-ink-muted/50 focus:ring-2 focus:ring-brand-200 focus:border-brand-400 focus:outline-none transition-all"
            />
          </div>

          {/* Exam Date */}
          <div>
            <label className="block text-sm font-sans font-medium text-ink mb-1.5">
              When is your JEE exam?
            </label>
            <input
              data-testid="field-exam-date"
              type="date"
              value={examDate}
              onChange={e => setExamDate(e.target.value)}
              min={TOMORROW}
              max={MAX_DATE}
              required
              className="w-full bg-white border border-stone-150 rounded-xl px-4 py-3 font-sans text-sm text-ink focus:ring-2 focus:ring-brand-200 focus:border-brand-400 focus:outline-none transition-all"
            />
          </div>

          {/* Study Hours Slider */}
          <div>
            <label className="block text-sm font-sans font-medium text-ink mb-3">
              How many hours can you study daily?
            </label>
            <div className="flex items-center gap-4">
              <input
                data-testid="field-hours-slider"
                type="range"
                min={2}
                max={8}
                step={1}
                value={hours}
                onChange={e => setHours(Number(e.target.value))}
                className="flex-1 h-1.5 accent-brand-400 cursor-pointer"
              />
              <span
                data-testid="field-hours-value"
                className="font-serif font-medium text-brand-400 w-12 text-right shrink-0 tabular-nums"
                style={{ fontSize: 28 }}
              >
                {hours}
              </span>
            </div>
            <div className="flex justify-between text-xs font-sans text-ink-muted mt-1.5 px-0.5">
              <span>2 hrs</span>
              <span>8 hrs</span>
            </div>
          </div>

          {/* Coaching pills */}
          <div>
            <label className="block text-sm font-sans font-medium text-ink mb-2">
              Are you in coaching?
            </label>
            <div className="flex gap-3">
              {[{ label: 'Yes', val: true }, { label: 'No', val: false }].map(({ label, val }) => (
                <button
                  key={label}
                  type="button"
                  data-testid={`coaching-${label.toLowerCase()}`}
                  onClick={() => setCoaching(val)}
                  className={`flex-1 py-2.5 rounded-full text-sm font-sans font-medium border transition-all ${
                    coaching === val
                      ? 'bg-brand-400 text-white border-brand-400'
                      : 'bg-white text-ink-muted border-stone-150 hover:border-brand-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Submit */}
          <button
            data-testid="step1-next-btn"
            type="submit"
            disabled={submitting || !examDate || !name}
            className="w-full bg-brand-400 text-white rounded-full py-3.5 font-sans font-medium text-sm hover:bg-brand-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
          >
            {submitting ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                Saving...
              </>
            ) : (
              'Next →'
            )}
          </button>
        </form>
      </div>

      {/* Error snackbar */}
      {error && (
        <div
          data-testid="step1-error-toast"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-white border border-red-200 text-red-700 text-sm font-sans px-5 py-3 rounded-full shadow-lg"
          style={{ whiteSpace: 'nowrap' }}
        >
          <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
          {error}
        </div>
      )}
    </div>
  );
}
