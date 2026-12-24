// Shared 3D room, left-wall openings, outdoor patio, and 1PP POV coordinates
// Every prop sits 100% flush with zero floating/clipping.
export const RUG_TOP_Y = 0.024;
export const TABLE_CENTER_Z = -0.62;
export const TABLE_WIDTH = 3.6;
export const TABLE_DEPTH = 1.48;
export const TABLE_TOP_Y = 0.42;

// Room shell bounds
export const ROOM_BACK_Z = -3.72;
export const ROOM_FRONT_Z = 4.55;
export const ROOM_LEFT_X = -4.6;
export const ROOM_RIGHT_X = 4.6;
export const ROOM_HEIGHT = 4.65;

// Left wall architectural openings (cut-out wall geometry, NOT flat stickers)
export const WINDOW_CENTER_Z = -1.6;
export const WINDOW_CENTER_Y = 2.08;
export const WINDOW_WIDTH = 1.88;
export const WINDOW_HEIGHT = 2.04;

export const DOOR_CENTER_Z = 0.92;
export const DOOR_WIDTH = 1.18;
export const DOOR_HEIGHT = 2.26;

// Gift box resting position:
// - Wrapped: centered on the walnut hearth table right in front of the seated 1PP viewer
// - Unwrapped: stays anchored slightly left while flaps fold flat beneath & lid rests neatly behind-left
export const BOX_CLOSED_POS: [number, number, number] = [0, TABLE_TOP_Y, -0.5];
export const BOX_OPEN_POS: [number, number, number] = [-1.14, TABLE_TOP_Y, -0.52];
// Removed lid sits neatly tilted behind the open box on the far-left edge (never occludes keepsakes)
export const LID_OPEN_OFFSET: [number, number, number] = [0, 0.06, -0.58];

// Three keepsake slots INSIDE the open gift box (depth + separation; visibly seated from frame 1 of reveal!)
export const INSIDE_GIFT_LOCAL: [number, number, number] = [-0.21, 0.08, 0.02];
export const INSIDE_LETTER_LOCAL: [number, number, number] = [0.16, 0.14, 0.12];
export const INSIDE_PHOTOS_LOCAL: [number, number, number] = [0.19, 0.08, -0.14];

// Final showcase slots on the walnut table after sequential 1-by-1 hand extraction
export const GIFT_ITEM_SLOT: [number, number, number] = [-0.34, TABLE_TOP_Y, -0.44];
export const LETTER_SLOT: [number, number, number] = [0.44, TABLE_TOP_Y, -0.38];
export const PHOTO_STRIP_SLOT: [number, number, number] = [1.18, TABLE_TOP_Y, -0.46];

// Physical unwrapping state machine stages
export type UnwrapStage =
  | 'wrapped'
  | 'untie_ribbon'
  | 'fold_paper'
  | 'lift_lid'
  | 'revealed';

// Camera / First-Person POV view states
export const CAMERA_HERO_POS: [number, number, number] = [0.06, 1.38, 1.48];
export const CAMERA_HERO_TARGET: [number, number, number] = [0.02, 0.72, -0.56];

export const CAMERA_OPEN_POS: [number, number, number] = [0.02, 1.42, 1.36];
export const CAMERA_OPEN_TARGET: [number, number, number] = [0.0, 0.6, -0.5];

// Auto zoom-out framing after the cat jumps onto the open flat box so the entire table & every keepsake are visible together
export const CAMERA_TABLE_WIDE_POS: [number, number, number] = [0.04, 2.02, 2.48];
export const CAMERA_TABLE_WIDE_TARGET: [number, number, number] = [-0.04, 0.56, -0.5];

export const CAMERA_GIFT_INSPECT_POS: [number, number, number] = [-0.34, 1.04, 0.62];
export const CAMERA_GIFT_INSPECT_TARGET: [number, number, number] = [-0.34, 0.62, -0.44];

export const CAMERA_BOX_INSPECT_POS: [number, number, number] = [-1.06, 1.24, 0.56];
export const CAMERA_BOX_INSPECT_TARGET: [number, number, number] = [-1.14, 0.56, -0.52];

export const CAMERA_FIREPLACE_POS: [number, number, number] = [0.0, 1.62, 0.85];
export const CAMERA_FIREPLACE_TARGET: [number, number, number] = [0.0, 1.72, -3.28];

// Close-up framing for the customizable painting hanging above the mantle
export const CAMERA_PAINTING_POS: [number, number, number] = [0.0, 2.94, -0.58];
export const CAMERA_PAINTING_TARGET: [number, number, number] = [0.0, 2.96, -2.9];

// Cozy close-up framing for the sleeping cat curled up on the flat open gift box
export const CAMERA_CAT_SLEEP_POS: [number, number, number] = [-0.94, 0.96, 0.34];
export const CAMERA_CAT_SLEEP_TARGET: [number, number, number] = [-1.14, 0.56, -0.52];

export const CAMERA_TREE_POS: [number, number, number] = [1.28, 1.56, 1.35];
export const CAMERA_TREE_TARGET: [number, number, number] = [2.62, 1.42, -2.35];

export const CAMERA_WINDOW_POS: [number, number, number] = [-1.75, 1.68, -0.82];
export const CAMERA_WINDOW_TARGET: [number, number, number] = [-5.8, 2.02, -1.78];

export const CAMERA_DOOR_POS: [number, number, number] = [-1.95, 1.55, 1.15];
export const CAMERA_DOOR_TARGET: [number, number, number] = [-4.6, 1.22, 0.92];

// Outdoor deck, step & snow surface elevations (single source of truth so the cat & footprints NEVER sink)
export const PORCH_DECK_TOP_Y = 0.02;
export const PORCH_STEP_TOP_Y = -0.09;
export const SNOW_GROUND_Y = -0.22;
export const MOON_WORLD_POS: [number, number, number] = [-34, 7.6, -9.8];
export const PATIO_SNOW_TARGET_POS: [number, number, number] = [-13.4, SNOW_GROUND_Y, -1.65];

// Outdoor patio tour:
// 1) Initial step outside following the cat out of the doorway
export const CAMERA_PATIO_POS: [number, number, number] = [-5.35, 1.42, 1.72];
export const CAMERA_PATIO_TARGET: [number, number, number] = [-5.78, 0.18, 0.38];
// 2) Glide straight to the customizable outdoor wood sign plaque ([-7.92, 1.48, -0.58])
export const CAMERA_PATIO_SIGN_POS: [number, number, number] = [-6.68, 1.5, 0.22];
export const CAMERA_PATIO_SIGN_TARGET: [number, number, number] = [-7.92, 1.48, -0.58];
// 3) Final behind-the-cat standing POV looking over the cat & snow footprints straight toward the detailed moon & stars!
export const CAMERA_PATIO_STANDING_POS: [number, number, number] = [-10.15, 0.72, -0.36];
export const CAMERA_PATIO_STANDING_TARGET: [number, number, number] = [-15.2, 0.82, -2.36];
// 4) Close-up 360° orbit view when clicking the cat in the snow (click again to return behind the cat!)
export const CAMERA_PATIO_CAT_POS: [number, number, number] = [-12.05, 0.42, -0.95];
export const CAMERA_PATIO_CAT_TARGET: [number, number, number] = [-13.4, SNOW_GROUND_Y + 0.18, -1.65];

// Optics (~45mm natural lens feel; extended far plane for outdoor moon & starry constellation dome)
export const CAMERA_FOV = 46;
export const CAMERA_NEAR = 0.08;
export const CAMERA_FAR = 90;
export const DEFAULT_EXPOSURE = 1.08;

export type RenderQuality = 'low' | 'medium' | 'high';

export interface QualityPresetConfig {
  label: string;
  dprCap: number;
  antialias: boolean;
  enableShadows: boolean;
  shadowSizeKey: number;
  shadowSizeFill: number;
  shadowRadius: number;
  enablePostFX: boolean;
  enableBloom: boolean;
  enableTransmission: boolean;
  anisotropyCap: number;
}

export const QUALITY_PRESETS: Record<RenderQuality, QualityPresetConfig> = {
  low: {
    label: 'Low',
    dprCap: 1.0,
    antialias: false,
    enableShadows: false,
    shadowSizeKey: 512,
    shadowSizeFill: 512,
    shadowRadius: 1,
    enablePostFX: false,
    enableBloom: false,
    enableTransmission: false,
    anisotropyCap: 1,
  },
  medium: {
    label: 'Medium',
    dprCap: 1.5,
    antialias: true,
    enableShadows: true,
    shadowSizeKey: 1024,
    shadowSizeFill: 512,
    shadowRadius: 2.5,
    enablePostFX: true,
    enableBloom: true,
    enableTransmission: false,
    anisotropyCap: 4,
  },
  high: {
    label: 'High',
    dprCap: 2.0,
    antialias: true,
    enableShadows: true,
    shadowSizeKey: 2048,
    shadowSizeFill: 1024,
    shadowRadius: 3.5,
    enablePostFX: true,
    enableBloom: true,
    enableTransmission: true,
    anisotropyCap: 8,
  },
};

export function detectDefaultQuality(isSoftwareGl: boolean): RenderQuality {
  if (isSoftwareGl) return 'low';
  if (typeof navigator === 'undefined') return 'medium';
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  if (isMobile || (typeof mem === 'number' && mem <= 4)) return 'medium';
  return 'high';
}
