export const MEDICAL_SHOPS_API = '/api/v1/medical/shops';
export const MEDICAL_LIST_ROUTE = '/(app)/medical/list';
export const MEDICAL_ADD_ROUTE = '/(app)/medical/add';

export function medicalBuildRoute(id: string, clusterId?: string) {
  const path = `/(app)/medical/${encodeURIComponent(id)}/build-config` as const;
  return clusterId ? `${path}?cluster_id=${encodeURIComponent(clusterId)}` as const : path;
}

export function medicalShopEndpoint(
  id: string,
  clusterId?: string,
  action?: 'subscription' | 'password' | 'verify' | 'build-config' | 'onboarding-status',
) {
  const path = `${MEDICAL_SHOPS_API}/${encodeURIComponent(id)}`;
  const endpoint = action ? `${path}/${action}` : path;
  return clusterId ? `${endpoint}?cluster_id=${encodeURIComponent(clusterId)}` : endpoint;
}
