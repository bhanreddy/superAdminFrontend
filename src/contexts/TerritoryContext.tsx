import { createContext, useContext } from 'react';
import type { Today } from '../services/territoryService';

export const TerritoryContext = createContext<{
  today?: Today;
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
}>({ loading: false, error: '', refresh: async () => {} });

export function useTerritory() {
  return useContext(TerritoryContext);
}
