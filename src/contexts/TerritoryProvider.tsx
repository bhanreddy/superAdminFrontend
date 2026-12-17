import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { PERMISSIONS } from '../constants/rbac';
import { useCluster } from './ClusterContext';
import { TerritoryContext } from './TerritoryContext';
import { errorText, territoryApi, type Today } from '../services/territoryService';

export function TerritoryProvider({ children }: { children: React.ReactNode }) {
  const { selectedCluster } = useCluster();
  const { user, role, can } = useAuth();
  return <TerritorySession key={[user?.id, role, selectedCluster?.cluster_id, can(PERMISSIONS.TERRITORY_MANAGE)].join(':')}>{children}</TerritorySession>;
}

function TerritorySession({ children }: { children: React.ReactNode }) {
  const { user, role, isFounder, can } = useAuth();
  const enabled = Boolean(user && (isFounder || role === 'TERRITORY_SUPER_ADMIN' || can(PERMISSIONS.TERRITORY_MANAGE)));
  const [today, setToday] = useState<Today>();
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState('');
  const pending = useRef<Promise<void> | null>(null);
  const refresh = useCallback(() => {
    if (!enabled) return Promise.resolve();
    if (pending.current) return pending.current;
    setLoading(true);
    pending.current = territoryApi.today().then((value) => {
      setToday(value);
      setError('');
    }).catch((cause) => {
      setError(errorText(cause));
      if (cause?.response?.status === 403) setToday(undefined);
    }).finally(() => {
      pending.current = null;
      setLoading(false);
    });
    return pending.current;
  }, [enabled]);

  useEffect(() => { void refresh(); }, [refresh]);
  const value = useMemo(() => ({ today, loading, error, refresh }), [today, loading, error, refresh]);
  return <TerritoryContext.Provider value={value}>{children}</TerritoryContext.Provider>;
}
