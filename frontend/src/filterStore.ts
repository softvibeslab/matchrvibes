import React, { createContext, useContext, useState, useCallback } from 'react';

export type Filters = {
  budget_min?: number;
  budget_max?: number;
  min_score?: number;
  urgencies?: string[];
  property_types?: string[];
  zones?: string[];
  sources?: string[];
};

const empty: Filters = {};

type Ctx = {
  filters: Filters;
  setFilters: (f: Filters) => void;
  reset: () => void;
  hasActive: boolean;
  toQuery: () => string;
};

const FilterContext = createContext<Ctx>({
  filters: empty,
  setFilters: () => {},
  reset: () => {},
  hasActive: false,
  toQuery: () => '',
});

export function FilterProvider({ children }: { children: React.ReactNode }) {
  const [filters, setFiltersState] = useState<Filters>(empty);

  const setFilters = useCallback((f: Filters) => setFiltersState(f), []);
  const reset = useCallback(() => setFiltersState(empty), []);

  const hasActive =
    filters.budget_min != null ||
    filters.budget_max != null ||
    filters.min_score != null ||
    !!(filters.urgencies && filters.urgencies.length) ||
    !!(filters.property_types && filters.property_types.length) ||
    !!(filters.zones && filters.zones.length) ||
    !!(filters.sources && filters.sources.length);

  const toQuery = useCallback(() => {
    const parts: string[] = [];
    parts.push('exclude_swiped=true');
    if (filters.budget_min != null) parts.push(`budget_min=${filters.budget_min}`);
    if (filters.budget_max != null) parts.push(`budget_max=${filters.budget_max}`);
    if (filters.min_score != null) parts.push(`min_score=${filters.min_score}`);
    if (filters.urgencies?.length) parts.push(`urgencies=${encodeURIComponent(filters.urgencies.join(','))}`);
    if (filters.property_types?.length)
      parts.push(`property_types=${encodeURIComponent(filters.property_types.join(','))}`);
    if (filters.zones?.length) parts.push(`zones=${encodeURIComponent(filters.zones.join(','))}`);
    if (filters.sources?.length) parts.push(`sources=${encodeURIComponent(filters.sources.join(','))}`);
    return parts.join('&');
  }, [filters]);

  return React.createElement(
    FilterContext.Provider,
    { value: { filters, setFilters, reset, hasActive, toQuery } },
    children
  );
}

export function useFilters() {
  return useContext(FilterContext);
}
