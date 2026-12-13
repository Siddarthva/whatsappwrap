import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Circle, Loader2, Shield } from 'lucide-react';
import { APP_CONFIG } from '@/config/appConfig';
import { computeAnalyticsAsync } from '@/engine/parser/workerRunner';
import { sanitizeDeck } from '@/engine/privacy/contentGuard';
import { validateDeckCards } from '@/engine/validation/schemas';
import { buildGroupDeck } from '@/features/group/registry';
import { buildPersonalDeck } from '@/features/personal/registry';
import { runGroqAnalysis } from '@/services/ai/groqAnalysis';
import { useAppStore } from '@/store/useAppStore';

const STAGES = [
  'Reading your conversation.',
  'Understanding conversation patterns.',
  'Calculating your statistics.',
  'Generating personalized insights.',
  'Creating your 30 cards.',
];

export function AnalysisPage() {
  const navigate = useNavigate();
  const conversation = useAppStore((s) => s.conversation);
  const aiConsentGranted = useAppStore((s) => s.aiConsentGranted);
  const setGeneratedDeck = useAppStore((s) => s.setGeneratedDeck);

  const [activeStep, setActiveStep] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!conversation || conversation.messages.length === 0) return;
    let cancelled = false;

    async function execute() {
      try {
        setActiveStep(0);
        await new Promise((r) => setTimeout(r, 120));
        if (cancelled) return;

        setActiveStep(1);
        await new Promise((r) => setTimeout(r, 120));
        if (cancelled) return;

        setActiveStep(2);
        const analytics = await computeAnalyticsAsync(conversation);
        if (cancelled) return;

        setActiveStep(3);
        let aiInsights = {};
        let aiWarnings = [];

        if (APP_CONFIG.groq.enabled && (!APP_CONFIG.groq.requireConsent || aiConsentGranted)) {
          const aiRes = await runGroqAnalysis({
            conversation,
            analytics,
            aiConsentGranted,
          });
          aiInsights = aiRes.insightsByCardId;
          aiWarnings = aiRes.warnings;
        }
        if (cancelled) return;

        setActiveStep(4);
        const rawCards =
          conversation.mode === 'group'
            ? buildGroupDeck({ conversation, analytics, aiInsights })
            : buildPersonalDeck({ conversation, analytics, aiInsights });

        const { cards } = sanitizeDeck(rawCards, conversation.messages || []);

        if (!validateDeckCards(cards)) {
          throw new Error('Generated deck failed schema or privacy validation.');
        }

        await setGeneratedDeck({ analytics, cards, aiWarnings });
        if (!cancelled) {
          navigate('/wrapped', { replace: true });
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Analysis failed.');
        }
      }
    }

    execute();
    return () => {
      cancelled = true;
    };
  }, [conversation, aiConsentGranted, setGeneratedDeck, navigate]);

  if (!conversation || conversation.messages.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-ink">No active conversation loaded</h1>
        <p className="mt-2 text-sm text-ink-muted">Upload a WhatsApp .txt export first.</p>
        <Link
          to="/import"
          className="mt-6 inline-flex rounded-full bg-forest px-6 py-3 text-sm font-bold text-mint"
        >
          Create Wrapped
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
      <div className="rounded-3xl border border-line-subtle bg-surface p-8 shadow-card">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-wa-green">
          <Shield className="h-4 w-4" />
          <span>{conversation.mode === 'group' ? 'Group Wrapped' : 'Personal Wrapped'}</span>
        </div>

        <h1 className="mt-2 font-display text-2xl font-bold text-ink">
          Building your 30 cards
        </h1>

        <div className="mt-6 space-y-3">
          {STAGES.map((label, idx) => {
            const done = idx < activeStep;
            const current = idx === activeStep && !error;
            return (
              <div
                key={label}
                className={`flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-sm transition ${
                  current
                    ? 'border-emerald bg-soft-bg font-semibold text-forest'
                    : done
                      ? 'border-line-subtle bg-soft-bg/50 text-ink'
                      : 'border-line-subtle bg-surface text-ink-muted'
                }`}
              >
                {done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-wa-green" />
                ) : current ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-wa-green" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-ink-muted/40" />
                )}
                <span>{label}</span>
              </div>
            );
          })}
        </div>

        {error && (
          <div className="mt-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-xs text-red-900">
            <strong>Error:</strong> {error}
            <div className="mt-3">
              <Link to="/import" className="font-bold underline">
                Return to Upload
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
