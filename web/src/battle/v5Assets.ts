import type { Archetype, BattleCardId, BossId, CardSkin, DeviceId } from './battleTypes.ts';

const RAW_SVG_URLS = import.meta.glob('./assets/**/*.svg', {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const UNIFIED_MIC_KEY = './assets/mic/studio_mic_akg_c214.svg';

function requireAssetUrl(relPath: string): string {
  const hit = RAW_SVG_URLS[relPath];
  if (hit) return hit;
  return RAW_SVG_URLS[UNIFIED_MIC_KEY] || '';
}

export type JoiPose =
  | 'idle'
  | 'happy'
  | 'serious'
  | 'surprised'
  | 'cat'
  | 'sad'
  | 'side'
  | 'back'
  | 'bust_idle'
  | 'bust_happy'
  | 'bust_serious'
  | 'bust_surprised'
  | 'f0'
  | 'f1'
  | 'f2'
  | 'f3';

export type ZhouxinPose =
  | 'idle'
  | 'happy'
  | 'call'
  | 'sad'
  | 'surprised'
  | 'side'
  | 'back'
  | 'battle_idle'
  | 'battle_cast'
  | 'battle_guard';

export function getJoiSpriteUrl(skin: CardSkin, pose: JoiPose = 'idle'): string {
  if (skin === 'flowers') {
    const safePose = pose === 'sad' ? 'serious' : pose;
    if (safePose === 'f0' || safePose === 'f1' || safePose === 'f2' || safePose === 'f3') {
      return requireAssetUrl(`./assets/joi_flowers/joi_flowers_idle_${safePose}.svg`);
    }
    if (safePose === 'side' || safePose === 'back') {
      return requireAssetUrl(`./assets/joi_flowers/joi_flowers_${safePose}_idle.svg`);
    }
    if (safePose.startsWith('bust_')) {
      return requireAssetUrl(`./assets/joi_flowers/joi_flowers_${safePose}.svg`);
    }
    return requireAssetUrl(`./assets/joi_flowers/joi_flowers_front_${safePose}.svg`);
  }

  const safePose = pose === 'cat' ? 'happy' : pose;
  if (safePose === 'f0' || safePose === 'f1' || safePose === 'f2' || safePose === 'f3') {
    return requireAssetUrl(`./assets/joi_library/joi_idle_${safePose}.svg`);
  }
  if (safePose === 'side' || safePose === 'back') {
    return requireAssetUrl(`./assets/joi_library/joi_${safePose}_idle.svg`);
  }
  if (safePose.startsWith('bust_')) {
    return requireAssetUrl(`./assets/joi_library/joi_${safePose}.svg`);
  }
  return requireAssetUrl(`./assets/joi_library/joi_front_${safePose}.svg`);
}

export function getJoiIdleFrames(skin: CardSkin): [string, string, string, string] {
  return [
    getJoiSpriteUrl(skin, 'f0'),
    getJoiSpriteUrl(skin, 'f1'),
    getJoiSpriteUrl(skin, 'f2'),
    getJoiSpriteUrl(skin, 'f3'),
  ];
}

/** Unified broadcast microphone shared across Library & Flowers skins. */
export function getStudioMicUrl(): string {
  return requireAssetUrl(UNIFIED_MIC_KEY);
}

export function getZhouxinUrl(pose: ZhouxinPose = 'idle'): string {
  return requireAssetUrl(`./assets/zhouxin/zhouxin_${pose}.svg`);
}

export function getBossSpriteUrl(bossId: BossId): string {
  switch (bossId) {
    case 'boss_1':
      return requireAssetUrl('./assets/bosses/boss1_monday8am_cold_air.svg');
    case 'boss_2':
      return requireAssetUrl('./assets/bosses/boss2_3am_sleep_god.svg');
    case 'boss_3':
      return requireAssetUrl('./assets/bosses/boss3_thesis_golem.svg');
    default:
      return requireAssetUrl(`./assets/bosses/${bossId}.svg`);
  }
}

export function getCardTemplateUrl(archetype: Archetype): string {
  return requireAssetUrl(`./assets/card_templates/luxury_card_${archetype}.svg`);
}

export function getCardArtUrl(cardId: BattleCardId): string {
  return requireAssetUrl(`./assets/cards_186/art_${cardId}.svg`);
}

export function getDeviceIconUrl(deviceId: DeviceId): string {
  return requireAssetUrl(`./assets/device_icons/${deviceId}.svg`);
}

export const BUNDLED_SVG_PATHS: readonly string[] = Object.keys(RAW_SVG_URLS).sort();

export const ASSET_REGISTRY_COUNTS = {
  totalSvgs: BUNDLED_SVG_PATHS.length,
  cardArts186: BUNDLED_SVG_PATHS.filter((p) => p.startsWith('./assets/cards_186/art_story_')).length,
  deviceIcons: BUNDLED_SVG_PATHS.filter((p) => p.startsWith('./assets/device_icons/dev_')).length,
  cardTemplates: BUNDLED_SVG_PATHS.filter((p) => p.startsWith('./assets/card_templates/luxury_card_')).length,
  bossSprites: BUNDLED_SVG_PATHS.filter((p) => p.startsWith('./assets/bosses/')).length,
  unifiedMic: UNIFIED_MIC_KEY,
} as const;

/**
 * Persistent Image preload cache so in-flight SVG fetches are never aborted
 * when screens unmount rapidly during transitions or E2E flows.
 */
const PRELOAD_CACHE = new Map<string, HTMLImageElement>();

export function preloadAssetUrls(urls: readonly string[]): void {
  if (typeof Image === 'undefined') return;
  for (const url of urls) {
    if (!url || PRELOAD_CACHE.has(url)) continue;
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    PRELOAD_CACHE.set(url, img);
  }
}

export function preloadCoreV5Assets(): void {
  const coreUrls = BUNDLED_SVG_PATHS.filter((p) => !p.startsWith('./assets/cards_186/')).map(
    (p) => RAW_SVG_URLS[p]
  );
  preloadAssetUrls(coreUrls);
}

export function preloadCardArtUrls(cardIds: readonly BattleCardId[]): void {
  preloadAssetUrls(cardIds.map((id) => getCardArtUrl(id)));
}
