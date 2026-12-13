import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { APP_CONFIG } from '@/config/appConfig';
import { useAppStore } from '@/store/useAppStore';
import { AppRouter } from './router';

export function App() {
  const initApp = useAppStore((s) => s.initApp);

  useEffect(() => {
    initApp();
  }, [initApp]);

  const reducedMotionSetting = !APP_CONFIG.animation.enabled
    ? 'always'
    : APP_CONFIG.animation.respectReducedMotion
      ? 'user'
      : 'never';

  return (
    <MotionConfig reducedMotion={reducedMotionSetting}>
      <BrowserRouter>
        <AppRouter />
      </BrowserRouter>
    </MotionConfig>
  );
}

export default App;
