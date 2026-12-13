import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Loader2, MessageCircle, Sparkles, Users } from 'lucide-react';
import { FadeSlide } from '@/components/animations/MotionPrimitives';
import { APP_CONFIG } from '@/config/appConfig';
import { useAppStore } from '@/store/useAppStore';

export function ChooseTypePage() {
  const navigate = useNavigate();
  const conversation = useAppStore((s) => s.conversation);
  const setModeOverride = useAppStore((s) => s.setModeOverride);
  const aiConsentGranted = useAppStore((s) => s.aiConsentGranted);
  const setAiConsentGranted = useAppStore((s) => s.setAiConsentGranted);
  const [submitting, setSubmitting] = useState(false);

  if (!conversation || conversation.messages.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-ink">No chat uploaded yet</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Upload a WhatsApp <code>.txt</code> export first before choosing your Wrapped mode.
        </p>
        <Link
          to="/import"
          className="mt-6 inline-flex rounded-full bg-forest px-6 py-3 text-sm font-bold text-mint"
        >
          Create Wrapped
        </Link>
      </div>
    );
  }

  const participantCount = conversation.participants.length;
  const recommendedMode = participantCount >= 3 ? 'group' : 'personal';
  const selectedMode = conversation.mode || recommendedMode;

  const cards = [
    {
      id: 'personal',
      title: 'Personal Wrapped',
      icon: MessageCircle,
      description:
        'For conversations between two people. Discover who texts first, who replies faster, your conversation patterns, memorable moments and shared inside jokes.',
      badge: '30 Cards',
      recommended: recommendedMode === 'personal',
    },
    {
      id: 'group',
      title: 'Group Wrapped',
      icon: Users,
      description:
        "For group conversations. Discover the most active members, group personalities, recurring jokes, silent MVPs and the group's funniest moments.",
      badge: '30 Cards',
      recommended: recommendedMode === 'group',
    },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <FadeSlide>
        <div className="text-center">
          <span className="inline-block rounded-full bg-surface px-3.5 py-1 text-xs font-bold text-forest border border-line-subtle">
            {participantCount} participants detected in {conversation.title}
          </span>
          <h1 className="mt-4 font-display text-3xl font-bold text-ink sm:text-4xl">
            What kind of conversation is this?
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Choose the experience that best matches your chat.
          </p>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {cards.map((option) => {
            const Icon = option.icon;
            const isSelected = selectedMode === option.id;

            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setModeOverride(option.id)}
                className={`flex flex-col justify-between rounded-[28px] border-2 p-7 text-left transition ${
                  isSelected
                    ? 'border-forest bg-surface shadow-card'
                    : 'border-line-subtle bg-surface/80 hover:border-wa-green/60'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl ${
                        isSelected ? 'bg-forest text-mint' : 'bg-soft-bg text-forest'
                      }`}
                    >
                      <Icon className="h-6 w-6" />
                    </span>

                    <div className="flex items-center gap-2">
                      {option.recommended && (
                        <span className="rounded-full bg-mint/70 px-3 py-1 text-[11px] font-bold text-forest">
                          Recommended
                        </span>
                      )}
                      <span className="rounded-full bg-soft-bg px-3 py-1 text-xs font-bold text-forest">
                        {option.badge}
                      </span>
                    </div>
                  </div>

                  <h2 className="mt-5 font-display text-2xl font-bold text-ink">{option.title}</h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">
                    {option.description}
                  </p>
                </div>

                <div className="mt-6 flex items-center gap-2 text-xs font-bold">
                  <CheckCircle2
                    className={`h-4 w-4 ${isSelected ? 'text-wa-green' : 'text-ink-muted/30'}`}
                  />
                  <span className={isSelected ? 'text-forest' : 'text-ink-muted'}>
                    {isSelected ? 'Selected' : 'Click to select'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Groq AI Consent Notice (asked once per session) */}
        {APP_CONFIG.groq.enabled && APP_CONFIG.groq.requireConsent && (
          <div className="mt-6 rounded-2xl border border-line-subtle bg-surface p-4 text-xs text-ink">
            <div className="flex items-start gap-2.5">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-wa-green" />
              <div className="flex-1">
                <div className="font-bold text-ink">Optional Groq AI Interpretation</div>
                <p className="mt-1 leading-relaxed text-ink-muted">
                  All statistics are computed locally. With your permission, only aggregate
                  numerical metrics and anonymized category counts (never raw messages or quotes)
                  are sent to Groq via <code>/api/groq</code> for generalized insights. If unchecked
                  or unavailable, deterministic insights are used automatically.
                </p>
                <label className="mt-2.5 inline-flex items-center gap-2 cursor-pointer font-semibold text-forest">
                  <input
                    type="checkbox"
                    checked={aiConsentGranted}
                    onChange={(e) => setAiConsentGranted(e.target.checked)}
                    className="h-4 w-4 accent-wa-green"
                  />
                  <span>
                    Allow Groq AI to interpret aggregate analytics for this Wrapped session
                  </span>
                </label>
              </div>
            </div>
          </div>
        )}

        <div className="mt-7 flex justify-center">
          <button
            type="button"
            disabled={submitting || !selectedMode}
            onClick={() => {
              setSubmitting(true);
              navigate('/analysis');
            }}
            className="inline-flex items-center gap-2 rounded-full bg-forest px-8 py-4 text-sm font-bold text-mint shadow-soft transition hover:bg-deep-green disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Starting Analysis...</span>
              </>
            ) : (
              <>
                <span>Generate My Wrapped</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </FadeSlide>
    </div>
  );
}
