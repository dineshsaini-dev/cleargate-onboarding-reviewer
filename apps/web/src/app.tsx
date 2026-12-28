import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FlaskConical, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, Route, Routes } from 'react-router';
import styles from './app.module.css';
import { Badge } from './components/badges.js';
import { EmptyMessage } from './components/ui.js';
import { CaseListPage } from './features/cases/case-list-page.js';
import { CaseDetailPage } from './features/review/case-detail-page.js';
import { ReviewerProvider, useReviewer } from './lib/reviewer.js';

const REVIEWER_NAME_MAX = 120;

function TopBar() {
  const { name, setName } = useReviewer();
  return (
    <header className={styles.topBar}>
      <div className={styles.topBarInner}>
        <Link to="/" className={styles.wordmark}>
          <ShieldCheck size={20} aria-hidden />
          ClearGate
        </Link>
        <Badge tone="neutral" icon={FlaskConical} label="Synthetic data" />
        <label className={styles.reviewer}>
          Reviewer
          <input
            value={name}
            maxLength={REVIEWER_NAME_MAX}
            autoComplete="off"
            placeholder="Enter your name"
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        </label>
      </div>
    </header>
  );
}

function NotFoundPage() {
  return (
    <EmptyMessage>
      <h1>Page not found</h1>
      <Link to="/">Go to the case list</Link>
    </EmptyMessage>
  );
}

export function App() {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: 1 } } }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <ReviewerProvider>
        <TopBar />
        <main className={styles.main}>
          <Routes>
            <Route index element={<CaseListPage />} />
            <Route path="cases/:caseId" element={<CaseDetailPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>
      </ReviewerProvider>
    </QueryClientProvider>
  );
}
