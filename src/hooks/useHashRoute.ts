import { useEffect, useState } from 'react';

export type AppView = 'stats' | 'pick';

function parseHash(): AppView {
  return window.location.hash === '#/pick' ? 'pick' : 'stats';
}

export function useHashRoute(): { view: AppView; hrefFor: (view: AppView) => string } {
  const [view, setView] = useState<AppView>(() => parseHash());

  useEffect(() => {
    const onHashChange = () => {
      setView(parseHash());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return {
    view,
    hrefFor: (target) => (target === 'pick' ? '#/pick' : '#/stats'),
  };
}
