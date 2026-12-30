import { useEffect, useState } from 'react';
import type { GameId, Snapshot } from './data/types';
import { loadSnapshot } from './data/loadSnapshot';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { StatsPage } from './pages/StatsPage';
import { PickerPage } from './pages/PickerPage';
import { useHashRoute } from './hooks/useHashRoute';
import { IconInfo, IconRefresh } from './components/icons';

type DataState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; snapshots: Record<GameId, Snapshot> };

function LoadingState() {
  return (
    <main id="main" className="state-main">
      <div className="container">
        <div className="state-panel" role="status" aria-live="polite">
          <div className="loading-balls" aria-hidden="true">
            <span className="loading-ball loading-ball--red" />
            <span className="loading-ball loading-ball--blue" />
            <span className="loading-ball loading-ball--plain" />
          </div>
          <span className="eyebrow">LOADING DATA</span>
          <h1>正在整理最近 200 期开奖数据</h1>
          <p>马上就要好了，数据只从本地静态快照读取。</p>
        </div>
      </div>
    </main>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <main id="main" className="state-main">
      <div className="container">
        <div className="state-panel" role="alert">
          <span className="state-icon">
            <IconInfo />
          </span>
          <span className="eyebrow">DATA UNAVAILABLE</span>
          <h1>开奖数据没有加载成功</h1>
          <p>{message}</p>
          <button type="button" className="retry-button" onClick={onRetry}>
            <IconRefresh />
            重新加载
          </button>
        </div>
      </div>
    </main>
  );
}

export default function App() {
  const { view, hrefFor } = useHashRoute();
  const [state, setState] = useState<DataState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ status: 'loading' });
    Promise.all([loadSnapshot('ssq'), loadSnapshot('dlt')])
      .then(([ssq, dlt]) => {
        if (active) setState({ status: 'ready', snapshots: { ssq, dlt } });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState({
          status: 'error',
          message:
            error instanceof Error
              ? error.message
              : '读取数据时出现未知错误，请稍后重试。',
        });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  return (
    <>
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      <Header view={view} hrefFor={hrefFor} />
      <div className="disclaimer-bar">
        <div className="container">
          <IconInfo />
          <span>
            仅供数据统计与娱乐参考，不构成投注建议。开奖相互独立，历史数据无法预测未来，请理性购彩。
          </span>
        </div>
      </div>

      {state.status === 'ready' ? (
        view === 'stats' ? (
          <StatsPage snapshots={state.snapshots} />
        ) : (
          <PickerPage snapshots={state.snapshots} />
        )
      ) : state.status === 'loading' ? (
        <LoadingState />
      ) : (
        <ErrorState message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      )}

      <Footer />
    </>
  );
}
