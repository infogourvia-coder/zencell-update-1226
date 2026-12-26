"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  QUOTE_LIST_STORAGE_KEY,
  formatQuoteListSummary,
  normalizeQuoteItems,
  type QuoteItem,
} from "@/lib/quote-list";

type QuoteListContextValue = {
  items: QuoteItem[];
  count: number;
  summary: string;
  hasItem: (id: string) => boolean;
  toggleItem: (item: QuoteItem) => void;
  removeItem: (id: string) => void;
  clearList: () => void;
};

const QuoteListContext = createContext<QuoteListContextValue | null>(null);

function readStoredQuoteList(): QuoteItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(QUOTE_LIST_STORAGE_KEY);
    if (!raw) return [];
    return normalizeQuoteItems(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function QuoteListProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<QuoteItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // Hydrate after mount to avoid SSR/client mismatch
    const stored = readStoredQuoteList();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setItems(stored);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(QUOTE_LIST_STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* ignore storage quota errors */
    }
  }, [items, hydrated]);

  const hasItem = useCallback((id: string) => items.some((i) => i.id === id), [items]);

  const toggleItem = useCallback((item: QuoteItem) => {
    setItems((prev) => {
      if (prev.some((i) => i.id === item.id)) {
        return prev.filter((i) => i.id !== item.id);
      }
      return normalizeQuoteItems([...prev, item]);
    });
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const clearList = useCallback(() => {
    setItems([]);
  }, []);

  const summary = useMemo(() => formatQuoteListSummary(items), [items]);

  const value = useMemo(
    () => ({
      items,
      count: items.length,
      summary,
      hasItem,
      toggleItem,
      removeItem,
      clearList,
    }),
    [items, summary, hasItem, toggleItem, removeItem, clearList]
  );

  return <QuoteListContext.Provider value={value}>{children}</QuoteListContext.Provider>;
}

export function useQuoteList(): QuoteListContextValue {
  const ctx = useContext(QuoteListContext);
  if (!ctx) {
    return {
      items: [],
      count: 0,
      summary: "",
      hasItem: () => false,
      toggleItem: () => {},
      removeItem: () => {},
      clearList: () => {},
    };
  }
  return ctx;
}
