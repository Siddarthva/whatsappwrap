import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { APP_CONFIG } from '@/config/appConfig';

const MotionDiv = motion.div;

export function FadeSlide({ children, delay = 0, className = '' }) {
  const prefersReduced = useReducedMotion();
  const shouldDisable =
    !APP_CONFIG.animation.enabled ||
    (APP_CONFIG.animation.respectReducedMotion && prefersReduced);

  if (shouldDisable) {
    return <div className={className}>{children}</div>;
  }

  return (
    <MotionDiv
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </MotionDiv>
  );
}

export function CountUpValue({ value, className = '', staticRender = false }) {
  const prefersReduced = useReducedMotion();
  const shouldDisable =
    staticRender ||
    !APP_CONFIG.animation.enabled ||
    (APP_CONFIG.animation.respectReducedMotion && prefersReduced);

  const numericMatch = String(value || '').replace(/,/g, '').match(/^(\d+)$/);
  const target = numericMatch ? Number(numericMatch[1]) : null;
  const [display, setDisplay] = useState(target !== null && !shouldDisable ? 0 : value);

  useEffect(() => {
    if (target === null || shouldDisable) {
      setDisplay(value);
      return;
    }

    let rafId;
    const duration = 500;
    const start = performance.now();

    const step = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(target * eased);
      setDisplay(new Intl.NumberFormat('en-US').format(current));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplay(value);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, target, shouldDisable]);

  return <span className={className}>{display}</span>;
}
