import { PetInputSchema, type PetInput, type RouteId } from '@baybridge/shared';

export { PetInputSchema };
export type { PetInput };

export type Destination = 'macau' | 'hk' | 'mainland';

export const ROUTE_LABEL: Record<RouteId, string> = {
  'mainland-macau': '内地 → 澳门',
  'mainland-hk': '内地 → 香港',
  'hk-mainland': '香港 → 内地',
  'macau-mainland': '澳门 → 内地',
};

export const ROUTE_DESTINATION: Record<RouteId, Destination> = {
  'mainland-macau': 'macau',
  'mainland-hk': 'hk',
  'hk-mainland': 'mainland',
  'macau-mainland': 'mainland',
};

export function isOutbound(route: RouteId): boolean {
  return route === 'mainland-macau' || route === 'mainland-hk';
}

export function destinationOf(route: RouteId): Destination {
  return ROUTE_DESTINATION[route];
}

/** 只有从内地出境的方向需要抗体等待期；回内地只看芯片与证书。 */
export function requiresTiter(route: RouteId): boolean {
  return isOutbound(route);
}
