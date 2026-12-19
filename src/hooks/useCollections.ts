import { useCallback, useEffect, useState } from 'react';
import * as founderDb from '../services/founderSupabase';
import type { CollectionListParams } from '../services/founderSupabase';

type Filters = Omit<CollectionListParams, 'page' | 'pageSize'>;
const PAGE_SIZE = 20;

export function useCollections(approvalsOnly: boolean) {
  const [filters, setFilters] = useState<Filters>({
    period: approvalsOnly ? 'ALL' : 'THIS_MONTH',
    status: approvalsOnly ? 'PENDING' : 'ALL',
  });
  const [page, setPage] = useState(0);
  const [data, setData] = useState<Awaited<ReturnType<typeof founderDb.listCollections>>>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion(v => v + 1), []);
  const filter = useCallback((patch: Partial<Filters>) => {
    setPage(0);
    setFilters(prev => ({ ...prev, ...patch }));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    founderDb.listCollections({ ...filters, page, pageSize: PAGE_SIZE }).then(result => {
      if (cancelled) return;
      // Reviewing the last item on a page can shrink the pending queue.
      const last = Math.max(0, Math.ceil(result.total / PAGE_SIZE) - 1);
      if (page > last) {
        setPage(last);
        return;
      }
      setData(result);
      setLoading(false);
    }).catch(error => {
      if (cancelled) return;
      setData(undefined);
      setError(error?.response?.data?.error || error?.message || 'Failed to load collections.');
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [filters, page, version]);

  return {
    rows: data?.rows ?? [], total: data?.total ?? 0, summary: data?.summary, page, pageSize: PAGE_SIZE,
    loading, error, filters, filter, setPage, refresh,
  };
}
