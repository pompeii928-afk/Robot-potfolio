export const BUNDLED_ASSETS = {
  heroRobotArm: '/assets/images/hero_robot_arm_1786764552106.jpg',
  robotBlueprint: '/assets/images/robot_blueprint_1786764563396.jpg',
  deliveryBot: '/assets/images/delivery_bot_1786764573579.jpg',
  sixDofArm: '/assets/images/six_dof_arm_1786764586533.jpg',
} as const;

const LEGACY_ASSET_MAP: Record<string, string> = {
  '/src/assets/images/hero_robot_arm_1786764552106.jpg': BUNDLED_ASSETS.heroRobotArm,
  '/src/assets/images/robot_blueprint_1786764563396.jpg': BUNDLED_ASSETS.robotBlueprint,
  '/src/assets/images/delivery_bot_1786764573579.jpg': BUNDLED_ASSETS.deliveryBot,
  '/src/assets/images/six_dof_arm_1786764586533.jpg': BUNDLED_ASSETS.sixDofArm,
};

/**
 * Resolves legacy '/src/assets/images/*.jpg' paths (including ones already persisted in Firestore)
 * to public '/assets/images/*.jpg' URLs so they never 404 in production builds or break server bundling.
 */
export function resolveAssetUrl(url?: string | null, fallback = ''): string {
  if (!url) return fallback;
  const trimmed = url.trim();
  if (trimmed in LEGACY_ASSET_MAP) {
    return LEGACY_ASSET_MAP[trimmed];
  }
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  if (withSlash in LEGACY_ASSET_MAP) {
    return LEGACY_ASSET_MAP[withSlash];
  }
  for (const [legacyPath, publicUrl] of Object.entries(LEGACY_ASSET_MAP)) {
    const fileName = legacyPath.split('/').pop();
    if (fileName && trimmed.endsWith(fileName)) {
      return publicUrl;
    }
  }
  return trimmed;
}
