import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

type Preferences = { starred: string[]; list: boolean };
const defaults: Preferences = { starred: [], list: false };

// ExecutiveWorkspace remounts on an account or cluster change. Only store
// route names and layout preference, never workspace data or permissions.
export function useWorkspacePreferences(scope: string) {
  const key = 'dashboard:directory:' + scope;
  const [prefs, setPrefs] = useState<Preferences>(defaults);
  const [changed, setChanged] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    if (changed) return;
    let active = true;
    void AsyncStorage.getItem(key)
      .then((raw) => {
        if (!raw || !active) return;
        const saved = JSON.parse(raw);
        setPrefs({
          starred: Array.isArray(saved?.starred)
            ? saved.starred.filter((v: unknown) => typeof v === 'string')
            : [],
          list: saved?.list === true,
        });
      })
      .catch(() => {
        /* Invalid or missing preferences fall back to the default view. */
      });
    return () => {
      active = false;
    };
  }, [key, changed]);
  useEffect(() => {
    if (!changed) return;
    void AsyncStorage.setItem(key, JSON.stringify(prefs)).then(
      () => setSaveFailed(false),
      () => setSaveFailed(true),
    );
  }, [key, prefs, changed]);

  const toggleStar = useCallback((route: string) => {
    setChanged(true);
    setPrefs((prev) => ({
      ...prev,
      starred: prev.starred.includes(route)
        ? prev.starred.filter((r) => r !== route)
        : [...prev.starred, route],
    }));
  }, []);
  const setList = (list: boolean) => {
    setChanged(true);
    setPrefs((prev) => ({ ...prev, list }));
  };
  return { ...prefs, toggleStar, setList, saveFailed };
}
