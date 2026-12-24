export type GiftItemType =
  | 'teddy'
  | 'flower'
  | 'gingerbread'
  | 'cocoa'
  | 'snowglobe'
  | 'star'
  | 'custom';

export type CatVariant =
  | 'ginger'
  | 'tuxedo'
  | 'calico'
  | 'siamese'
  | 'grey'
  | 'black'
  | 'lavender';

export interface CatVariantPalette {
  value: CatVariant;
  label: string;
  body: string;
  stripe: string;
  cream: string;
  earPink: string;
  eye: string;
  eyeEmissive: string;
  sheen: string;
}

export const CAT_VARIANT_OPTIONS: ReadonlyArray<CatVariantPalette> = [
  {
    value: 'ginger',
    label: 'Ginger Tabby',
    body: '#d98a4e',
    stripe: '#a85b2a',
    cream: '#f5e9d7',
    earPink: '#e59a9c',
    eye: '#d99a26',
    eyeEmissive: '#ffb838',
    sheen: '#f5cfa6',
  },
  {
    value: 'tuxedo',
    label: 'Tuxedo',
    body: '#232428',
    stripe: '#141518',
    cream: '#f5f5f5',
    earPink: '#dfa0a4',
    eye: '#4caf50',
    eyeEmissive: '#388e3c',
    sheen: '#6e7280',
  },
  {
    value: 'calico',
    label: 'Calico',
    body: '#f2e8dc',
    stripe: '#c9743c',
    cream: '#2d2420',
    earPink: '#e49da0',
    eye: '#c6932b',
    eyeEmissive: '#a6761f',
    sheen: '#fff7ec',
  },
  {
    value: 'siamese',
    label: 'Siamese',
    body: '#e8dcc8',
    stripe: '#533d31',
    cream: '#f7efe3',
    earPink: '#c98f8e',
    eye: '#4c8ed9',
    eyeEmissive: '#2c68ad',
    sheen: '#fff5e4',
  },
  {
    value: 'grey',
    label: 'Silver Grey',
    body: '#7d8591',
    stripe: '#505763',
    cream: '#eaedf2',
    earPink: '#cfa0a4',
    eye: '#68b38a',
    eyeEmissive: '#3c7a58',
    sheen: '#cfd6e0',
  },
  {
    value: 'black',
    label: 'Midnight Black',
    body: '#1c1c21',
    stripe: '#111114',
    cream: '#2c2c34',
    earPink: '#9e7075',
    eye: '#d4a63a',
    eyeEmissive: '#9c7420',
    sheen: '#4d4d5c',
  },
  {
    value: 'lavender',
    label: 'Lavender Dream',
    body: '#a689c7',
    stripe: '#6f4c94',
    cream: '#f3ebfc',
    earPink: '#e3a5be',
    eye: '#4ade80',
    eyeEmissive: '#22c55e',
    sheen: '#e9d5ff',
  },
];

export interface PolaroidPhoto {
  id: string;
  url: string;
  caption: string;
}

export interface GiftConfig {
  version: number;
  updatedAt: string;
  siteTitle: string;
  recipientLabel: string;
  senderLabel: string;
  giftType: GiftItemType;
  customGiftLabel: string;
  giftCaption: string;
  boxCaption: string;
  fireplaceCaption: string;
  paintingCaption: string;
  catCaption: string;
  outdoorSignText: string;
  boxColor: string;
  lidColor: string;
  ribbonColor: string;
  ropeColor: string;
  treeFoliageColor: string;
  treeLightColorA: string;
  treeLightColorB: string;
  treeOrnamentColorA: string;
  treeOrnamentColorB: string;
  treeStarColor: string;
  wallColor: string;
  curtainColor: string;
  catVariant: CatVariant;
  paintingUrl: string;
  letterTitle: string;
  letterBody: string;
  photos: PolaroidPhoto[];
  audioEnabledByDefault: boolean;
  snowEnabled: boolean;
}

export const PAINTING_PRESET_OPTIONS: ReadonlyArray<{
  value: string;
  label: string;
  subtitle: string;
}> = [
  { value: 'painting:cabin', label: 'Winter Cabin', subtitle: 'Moonlit snowy hills & warm hearth' },
  { value: 'painting:aurora', label: 'Northern Pines', subtitle: 'Emerald & violet aurora sky' },
  { value: 'painting:village', label: 'Snowy Village', subtitle: 'Lantern-lit alpine rooftops' },
  { value: 'painting:starry', label: 'Midnight Sky', subtitle: 'Crisp winter constellations' },
];

export const GIFT_ITEM_OPTIONS: ReadonlyArray<{
  value: GiftItemType;
  label: string;
  subtitle: string;
}> = [
  { value: 'teddy', label: 'Teddy Bear', subtitle: 'Plush bear with knit scarf' },
  { value: 'flower', label: 'Winter Rose Bouquet', subtitle: 'Layered crimson roses & holly' },
  { value: 'gingerbread', label: 'Gingerbread', subtitle: 'Iced cookie with candy buttons' },
  { value: 'cocoa', label: 'Hot Cocoa Mug', subtitle: 'Stoneware mug & candy cane' },
  { value: 'snowglobe', label: 'Snow Globe', subtitle: 'Swirling glass cabin globe' },
  { value: 'star', label: 'Star Ornament', subtitle: 'Faceted brushed-gold star' },
  { value: 'custom', label: 'Custom Label', subtitle: 'Engraved walnut brass plaque' },
];

export const DEFAULT_GIFT_CONFIG: GiftConfig = {
  version: 1,
  updatedAt: '2026-12-24T00:00:00.000Z',
  siteTitle: '',
  recipientLabel: 'Someone Special',
  senderLabel: 'With Warmest Wishes',
  giftType: 'teddy',
  customGiftLabel: 'Merry Christmas',
  giftCaption:
    'A cozy keepsake tucked into this box just for you—chosen as a small, lasting reminder of warm laughter, quiet winter nights, and how deeply appreciated you are this season.',
  boxCaption:
    'Wrapped slowly by hand in your favorite colors and tied with satin ribbon. Even after everything inside is unpacked, keep this box beside you as part of the memory.',
  fireplaceCaption:
    'Warm cedar and pine crackle softly behind the iron grate, casting slow amber light across the brick hearth—a quiet, steady warmth for the whole winter evening.',
  paintingCaption:
    'A quiet winter scene framed above the mantle—a small window into snowy pines, soft twilight, and peaceful stillness.',
  catCaption:
    'Fast asleep on the open gift box without a care in the world, curled up tight in the warm firelight. Tap again to step back and see the whole table.',
  outdoorSignText: '-lloyd was here',
  boxColor: '#5b2c6f',
  lidColor: '#4a235a',
  ribbonColor: '#4ade80',
  ropeColor: '#c4b5fd',
  treeFoliageColor: '#1b412e',
  treeLightColorA: '#4ade80',
  treeLightColorB: '#a855f7',
  treeOrnamentColorA: '#9333ea',
  treeOrnamentColorB: '#22c55e',
  treeStarColor: '#e9d5ff',
  wallColor: '#1f2d28',
  curtainColor: '#2e1f2c',
  catVariant: 'ginger',
  paintingUrl: 'painting:cabin',
  letterTitle: 'A Quiet Christmas Wish',
  letterBody: `May this winter evening wrap you in the quiet warmth of glowing embers, soft music, and unhurried joy.

As the snow drifts beyond the windowpane and the lights twinkle across the pines, I wanted to leave a little keepsake here—something you can return to whenever you need a reminder of how deeply appreciated you are.

Inside this box are three small pieces of the season: a cozy keepsake chosen just for you, a handful of treasured memories held in light, and this note with plenty of room for every word that matters.

Wishing you peaceful mornings, bright laughter around the table, and a new year overflowing with wonder.

Merry Christmas.`,
  photos: [
    {
      id: 'default-1',
      url: 'procedural:fireside',
      caption: 'By the crackling hearth',
    },
    {
      id: 'default-2',
      url: 'procedural:pines',
      caption: 'Quiet winter snowfall',
    },
    {
      id: 'default-3',
      url: 'procedural:eve',
      caption: 'Golden Christmas eve',
    },
  ],
  audioEnabledByDefault: true,
  snowEnabled: true,
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const RASTER_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
const PROCEDURAL_PHOTO_RE = /^procedural:(fireside|pines|eve)$/;
const PROCEDURAL_PAINTING_RE = /^painting:(cabin|aurora|village|starry)$/;

const ALLOWED_GIFT_TYPES = new Set<GiftItemType>([
  'teddy',
  'flower',
  'gingerbread',
  'cocoa',
  'snowglobe',
  'star',
  'custom',
]);

const ALLOWED_CAT_VARIANTS = new Set<CatVariant>([
  'ginger',
  'tuxedo',
  'calico',
  'siamese',
  'grey',
  'black',
  'lavender',
]);

export function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value === 'string' && HEX_COLOR_RE.test(value.trim())) {
    return value.trim().toLowerCase();
  }
  return fallback;
}

export function isValidPhotoUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 1_800_000) return false;
  if (PROCEDURAL_PHOTO_RE.test(trimmed)) return true;
  if (RASTER_DATA_URL_RE.test(trimmed)) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidPaintingUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 1_800_000) return false;
  if (PROCEDURAL_PAINTING_RE.test(trimmed)) return true;
  return isValidPhotoUrl(trimmed);
}

function clampString(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

export function sanitizeGiftConfigInput(
  raw: unknown,
  current: GiftConfig,
): GiftConfig {
  const input = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};

  const giftTypeRaw = input.giftType;
  const giftType: GiftItemType =
    typeof giftTypeRaw === 'string' && ALLOWED_GIFT_TYPES.has(giftTypeRaw as GiftItemType)
      ? (giftTypeRaw as GiftItemType)
      : current.giftType;

  // Intentionally generous limit (2 MB of text) so letters have effectively no word limit
  const letterBody =
    typeof input.letterBody === 'string'
      ? input.letterBody.slice(0, 2_000_000)
      : current.letterBody;

  let photos: PolaroidPhoto[] = current.photos;
  if (Array.isArray(input.photos)) {
    const cleaned: PolaroidPhoto[] = [];
    for (let i = 0; i < Math.min(input.photos.length, 24); i++) {
      const item = input.photos[i];
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      if (!isValidPhotoUrl(rec.url)) continue;
      const id =
        typeof rec.id === 'string' && rec.id.trim()
          ? rec.id.trim().slice(0, 64)
          : `photo-${i + 1}`;
      const caption =
        typeof rec.caption === 'string' ? rec.caption.trim().slice(0, 120) : '';
      cleaned.push({ id, url: rec.url.trim(), caption });
    }
    photos = cleaned;
  }

  return {
    version: current.version + 1,
    updatedAt: new Date().toISOString(),
    siteTitle:
      typeof input.siteTitle === 'string'
        ? input.siteTitle.trim().slice(0, 64)
        : current.siteTitle,
    recipientLabel: clampString(input.recipientLabel, current.recipientLabel, 80) || 'Someone Special',
    senderLabel: clampString(input.senderLabel, current.senderLabel, 80) || 'With Warmest Wishes',
    giftType,
    customGiftLabel: clampString(input.customGiftLabel, current.customGiftLabel, 48) || 'Merry Christmas',
    giftCaption:
      typeof input.giftCaption === 'string'
        ? input.giftCaption.trim().slice(0, 600)
        : current.giftCaption,
    boxCaption:
      typeof input.boxCaption === 'string'
        ? input.boxCaption.trim().slice(0, 600)
        : current.boxCaption,
    fireplaceCaption:
      typeof input.fireplaceCaption === 'string'
        ? input.fireplaceCaption.trim().slice(0, 600)
        : current.fireplaceCaption,
    paintingCaption:
      typeof input.paintingCaption === 'string'
        ? input.paintingCaption.trim().slice(0, 600)
        : current.paintingCaption,
    catCaption:
      typeof input.catCaption === 'string'
        ? input.catCaption.trim().slice(0, 600)
        : current.catCaption,
    outdoorSignText:
      clampString(input.outdoorSignText, current.outdoorSignText, 42) || '-lloyd was here',
    boxColor: sanitizeHexColor(input.boxColor, current.boxColor),
    lidColor: sanitizeHexColor(input.lidColor, current.lidColor),
    ribbonColor: sanitizeHexColor(input.ribbonColor, current.ribbonColor),
    ropeColor: sanitizeHexColor(input.ropeColor, current.ropeColor),
    treeFoliageColor: sanitizeHexColor(input.treeFoliageColor, current.treeFoliageColor),
    treeLightColorA: sanitizeHexColor(input.treeLightColorA, current.treeLightColorA),
    treeLightColorB: sanitizeHexColor(input.treeLightColorB, current.treeLightColorB),
    treeOrnamentColorA: sanitizeHexColor(input.treeOrnamentColorA, current.treeOrnamentColorA),
    treeOrnamentColorB: sanitizeHexColor(input.treeOrnamentColorB, current.treeOrnamentColorB),
    treeStarColor: sanitizeHexColor(input.treeStarColor, current.treeStarColor),
    wallColor: sanitizeHexColor(input.wallColor, current.wallColor),
    curtainColor: sanitizeHexColor(input.curtainColor, current.curtainColor),
    catVariant:
      typeof input.catVariant === 'string' && ALLOWED_CAT_VARIANTS.has(input.catVariant as CatVariant)
        ? (input.catVariant as CatVariant)
        : current.catVariant,
    paintingUrl: isValidPaintingUrl(input.paintingUrl)
      ? input.paintingUrl.trim()
      : current.paintingUrl,
    letterTitle: clampString(input.letterTitle, current.letterTitle, 140) || 'A Quiet Christmas Wish',
    letterBody,
    photos,
    audioEnabledByDefault:
      typeof input.audioEnabledByDefault === 'boolean'
        ? input.audioEnabledByDefault
        : current.audioEnabledByDefault,
    snowEnabled:
      typeof input.snowEnabled === 'boolean' ? input.snowEnabled : current.snowEnabled,
  };
}
