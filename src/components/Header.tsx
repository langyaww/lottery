import type { AppView } from '../hooks/useHashRoute';
import { IconChart, IconShuffle } from './icons';

interface HeaderProps {
  view: AppView;
  hrefFor: (view: AppView) => string;
}

export function Header({ view, hrefFor }: HeaderProps) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <a className="brand" href={hrefFor('stats')} aria-label="彩数笔记 · 数据观察">
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-copy">
            <strong>彩数笔记</strong>
            <small>LOTTERY DATA NOTES</small>
          </span>
        </a>
        <nav className="main-nav" aria-label="主导航">
          <a href={hrefFor('stats')} aria-current={view === 'stats' ? 'page' : undefined}>
            <IconChart />
            数据观察
          </a>
          <a href={hrefFor('pick')} aria-current={view === 'pick' ? 'page' : undefined}>
            <IconShuffle />
            模拟选号
          </a>
        </nav>
      </div>
    </header>
  );
}
