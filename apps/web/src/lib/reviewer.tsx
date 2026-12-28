import { createContext, type ReactNode, use, useState } from 'react';

const STORAGE_KEY = 'cleargate.reviewer';

interface Reviewer {
  name: string;
  setName: (name: string) => void;
}

const ReviewerContext = createContext<Reviewer | null>(null);

/** There is no login, so the reviewer types a name and the browser remembers it. */
export function ReviewerProvider({ children }: { children: ReactNode }) {
  const [name, setStoredName] = useState(() => localStorage.getItem(STORAGE_KEY) ?? '');
  function setName(next: string) {
    localStorage.setItem(STORAGE_KEY, next);
    setStoredName(next);
  }
  return <ReviewerContext value={{ name, setName }}>{children}</ReviewerContext>;
}

export function useReviewer(): Reviewer {
  const reviewer = use(ReviewerContext);
  if (reviewer === null) {
    throw new Error('useReviewer needs a ReviewerProvider');
  }
  return reviewer;
}
