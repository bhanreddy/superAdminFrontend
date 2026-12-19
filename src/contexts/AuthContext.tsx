import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { isAxiosError } from 'axios';
import { authService } from '../services/authService';
import type { ProfileResult } from '../services/authService';
import { clearTokens, getStoredAccessToken, getStoredRefreshToken, getTokenScope } from '../api/tokens';
import { setAuthInvalidationHandler } from '../api/superAdminClient';
import { AuthState } from '../types/auth';
import {
  Role,
  ROLE_LABELS,
  isFounderOrSuperAdmin,
  isSalesRole,
  isImplementationRole,
  isSupportRole,
} from '../constants/rbac';
import { useCluster } from './ClusterContext';
import { setAnalyticsActor } from '../services/founderSupabase';
import { clearSalesCommandCache } from '../hooks/useSalesCommand';

const initialState: AuthState = {
  user: null,
  session: null,
  loading: true,
  mustChangePassword: false,
  isSuperAdmin: false,
  currentAdmin: null,
  founder: null,
  internalUser: null,
  role: null,
  employeeId: null,
  permissions: [],
  assignedSchools: [],
  status: null,
};

const loggedOutState: AuthState = {
  user: null,
  session: null,
  loading: false,
  mustChangePassword: false,
  isSuperAdmin: false,
  currentAdmin: null,
  founder: null,
  internalUser: null,
  role: null,
  employeeId: null,
  permissions: [],
  assignedSchools: [],
  status: null,
};

export type AuthContextValue = AuthState & {
  sessionRestoreFailed: boolean;
  signOut: () => Promise<void>;
  refreshSessionProfile: () => Promise<void>;
  can: (permission: string) => boolean;
  canAccessSchool: (schoolId: number | string) => boolean;
  isFounder: boolean;
  isSales: boolean;
  isImplementation: boolean;
  isSupport: boolean;
  roleLabel: string;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function buildAuthState(profile: ProfileResult, accessToken: string): AuthState | null {
  if (!profile?.user) return null;
  const rawUser = profile.user;
  const status = rawUser.status || 'ACTIVE';
  if (status !== 'ACTIVE') {
    return null;
  }

  const role = (profile.role || rawUser.role || null) as Role | null;
  if (!role) return null;
  const employeeId = rawUser.employeeId || rawUser.employee_id || null;
  const permissions = Array.isArray(profile.permissions) ? profile.permissions : [];
  const assignedSchools = Array.isArray(profile.assignedSchools) ? profile.assignedSchools : [];
  const isFounder = isFounderOrSuperAdmin(role);

  return {
    user: {
      id: rawUser.id,
      email: rawUser.email,
      user_metadata: { full_name: rawUser.fullName || rawUser.full_name },
    },
    session: {
      access_token: accessToken,
      user: rawUser,
    },
    loading: false,
    mustChangePassword: Boolean(rawUser.mustChangePassword),
    isSuperAdmin: isFounder && profile.isSuperAdmin !== false,
    currentAdmin: profile.admin || {
      id: rawUser.id,
      email: rawUser.email,
      full_name: rawUser.fullName || rawUser.full_name,
      is_active: true,
    } as any,
    founder: profile.founder,
    internalUser: rawUser,
    role,
    employeeId,
    permissions,
    assignedSchools,
    status,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { selectedCluster, isClusterReady } = useCluster();
  const [state, setState] = useState<AuthState>(initialState);
  const mountedRef = useRef(true);

  const [sessionRestoreFailed, setSessionRestoreFailed] = useState(false);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const restoreSession = useCallback(async function restore(): Promise<void> {
    clearTimeout(retryTimer.current);
    const scope = getTokenScope();
    const isCurrent = () => mountedRef.current && scope === getTokenScope();

    try {
      const storedAccess = await getStoredAccessToken(scope);
      const storedRefresh = storedAccess ? null : await getStoredRefreshToken(scope);
      if (!isCurrent()) return;
      if (!storedAccess && !storedRefresh) {
        setSessionRestoreFailed(false);
        setState(loggedOutState);
        return;
      }

      const profile = await authService.getProfile();
      const accessToken = await getStoredAccessToken(scope);
      if (!isCurrent()) return;
      const resolved = accessToken && buildAuthState(profile, accessToken);
      if (resolved) {
        setState(resolved);
      } else {
        if (!(await clearTokens(scope))) return;
        if (mountedRef.current) setState(loggedOutState);
      }
      setSessionRestoreFailed(false);
    } catch (error) {
      if (!isCurrent()) return;
      const status = isAxiosError(error) ? error.response?.status : undefined;
      if (status === 401 || status === 403) {
        const cleared = await clearTokens(scope);
        if (cleared && mountedRef.current) {
          setSessionRestoreFailed(false);
          setState(loggedOutState);
        }
        return;
      }

      setSessionRestoreFailed(true);
      retryTimer.current = setTimeout(() => {
        if (isCurrent()) void restore();
      }, 5000);
    }
  }, []);

  const signOut = useCallback(async () => {
    clearTimeout(retryTimer.current);
    setAnalyticsActor(null);
    clearSalesCommandCache();
    await authService.signOut();
    setSessionRestoreFailed(false);
    setState(loggedOutState);
  }, []);

  useEffect(() => {
    setAnalyticsActor(state.user?.id || null);
    if (!state.user) clearSalesCommandCache();
  }, [state.user?.id]);

  useEffect(() => {
    setAuthInvalidationHandler(() => {
      if (!mountedRef.current) return;
      clearTimeout(retryTimer.current);
      setSessionRestoreFailed(false);
      setState(loggedOutState);
    });
    return () => setAuthInvalidationHandler(null);
  }, []);

  // Wait for ClusterProvider to restore the token namespace before reading storage.
  useEffect(() => {
    if (!isClusterReady) return;
    mountedRef.current = true;
    setState(initialState);
    setSessionRestoreFailed(false);
    void restoreSession();
    return () => {
      mountedRef.current = false;
      clearTimeout(retryTimer.current);
    };
  }, [restoreSession, isClusterReady, selectedCluster?.cluster_id]);

  // Refresh the CA menu after owner grants change; the API enforces grants on every request.
  useEffect(() => {
    if (state.role !== 'CA' && state.role !== 'CA_LEAD') return;
    const timer = setInterval(() => void restoreSession(), 30000);
    return () => clearInterval(timer);
  }, [state.role, restoreSession]);

  // Centralized permission check helper: can("students.import")
  const can = useCallback(
    (permission: string): boolean => {
      if (!state.role) return false;
      if (isFounderOrSuperAdmin(state.role)) return true;
      return state.permissions.includes(permission);
    },
    [state.role, state.permissions],
  );

  // Centralized school tenant access check: canAccessSchool(schoolId)
  const canAccessSchool = useCallback(
    (schoolId: number | string): boolean => {
      if (!state.role) return false;
      if (isFounderOrSuperAdmin(state.role) || state.permissions.includes('schools.read.all')) {
        return true;
      }
      return state.assignedSchools.includes(Number(schoolId));
    },
    [state.role, state.permissions, state.assignedSchools],
  );

  const isFounder = useMemo(() => isFounderOrSuperAdmin(state.role), [state.role]);
  const isSales = useMemo(() => isSalesRole(state.role), [state.role]);
  const isImplementation = useMemo(() => isImplementationRole(state.role), [state.role]);
  const isSupport = useMemo(() => isSupportRole(state.role), [state.role]);
  const roleLabel = useMemo(
    () => (state.role ? ROLE_LABELS[state.role] || state.role : 'Authorized User'),
    [state.role],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      sessionRestoreFailed,
      signOut,
      refreshSessionProfile: restoreSession,
      can,
      canAccessSchool,
      isFounder,
      isSales,
      isImplementation,
      isSupport,
      roleLabel,
    }),
    [
      state,
      sessionRestoreFailed,
      signOut,
      restoreSession,
      can,
      canAccessSchool,
      isFounder,
      isSales,
      isImplementation,
      isSupport,
      roleLabel,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
