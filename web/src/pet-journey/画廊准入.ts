import type { PetJourney, RouteId } from '@baybridge/shared';

export type GalleryCity = 'hk' | 'macau';

export function galleryDestination(route: RouteId): GalleryCity | null {
  return route === 'mainland-hk' ? 'hk' : route === 'mainland-macau' ? 'macau' : null;
}

/** 只采用当前旅程的服务端记录；页面预览、当前显示阶段和隔离解除均不参与解锁。 */
export function unlockedGalleryCity(journey: PetJourney | null | undefined): GalleryCity | null {
  if (!journey?.arrived || !journey.records.entryConfirmed || !journey.completedStages.includes('entry')) return null;
  return galleryDestination(journey.input.route);
}
