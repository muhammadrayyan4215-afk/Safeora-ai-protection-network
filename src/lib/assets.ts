export const SAFEORA_ASSETS = {
  heroCity: '/src/assets/images/hero_safeora_city_1798149016671.jpg',
  cctvTraffic: '/src/assets/images/cctv_demo_traffic_1798149017925.jpg',
  cctvPlaza: '/src/assets/images/cctv_demo_plaza_1798149018796.jpg',
  cctvEntrance: '/src/assets/images/cctv_demo_entrance_1798149018267.jpg',
} as const;

export function getCameraFeedImage(key: 'traffic' | 'plaza' | 'entrance'): string {
  switch (key) {
    case 'plaza':
      return SAFEORA_ASSETS.cctvPlaza;
    case 'entrance':
      return SAFEORA_ASSETS.cctvEntrance;
    default:
      return SAFEORA_ASSETS.cctvTraffic;
  }
}
