import { Link } from 'react-router-dom';
import { ArrowRight, Lock } from 'lucide-react';
import { FadeSlide } from '@/components/animations/MotionPrimitives';

export function LandingPage() {
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 sm:py-14">
      <section className="w-full max-w-5xl">
        <FadeSlide>
          <div className="rounded-[32px] border border-emerald/25 bg-gradient-to-br from-forest via-deep-green to-[#04140E] p-8 text-white shadow-card sm:p-14 lg:p-16">


            <h1 className="mt-6 max-w-3xl font-display text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Your conversations. Your year. Your story.
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-mint/85 sm:text-lg">
              Turn your WhatsApp conversations into a beautiful collection of personalized insights,
              memorable moments, statistics and inside jokes.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link
                to="/import"
                className="inline-flex items-center gap-2 rounded-full bg-emerald px-7 py-3.5 text-sm font-bold text-deep-green shadow-soft transition hover:brightness-105 sm:px-8 sm:py-4 sm:text-base"
              >
                <span>Create Your Wrapped</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </FadeSlide>
      </section>
    </div>
  );
}
