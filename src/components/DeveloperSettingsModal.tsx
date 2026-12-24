import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ImagePlus,
  Lock,
  LogOut,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  CAT_VARIANT_OPTIONS,
  DEFAULT_GIFT_CONFIG,
  GIFT_ITEM_OPTIONS,
  PAINTING_PRESET_OPTIONS,
  isValidPaintingUrl,
  isValidPhotoUrl,
  type GiftConfig,
  type PolaroidPhoto,
} from '../shared/giftConfig';
import { resolvePaintingDataUrl, resolvePolaroidDataUrl } from '../scene/textures';

interface DeveloperSettingsModalProps {
  open: boolean;
  config: GiftConfig;
  token: string | null;
  onTokenChange: (token: string | null) => void;
  onDraftChange: (next: GiftConfig) => void;
  onSaved: (saved: GiftConfig) => void;
  onClose: () => void;
}

const BOX_SWATCHES = [
  '#5b2c6f', // Deep royal purple
  '#a78bfa', // Soft lavender
  '#166534', // Forest green
  '#86efac', // Soft mint green
  '#4c1d95', // Dark plum
  '#14532d', // Deep pine
  '#8e1f2b', // Classic crimson
  '#f0e6d6', // Warm ivory
];

const RIBBON_SWATCHES = [
  '#4ade80', // Glowing emerald
  '#c084fc', // Soft purple
  '#9333ea', // Vibrant purple
  '#15803d', // Dark green
  '#d4a24e', // Antique gold
  '#f5ecdd', // Cream satin
  '#86efac', // Pastel mint
  '#e9d5ff', // Pale lilac
];

const FOLIAGE_SWATCHES = [
  '#1b412e', // Evergreen pine
  '#14532d', // Deep forest
  '#2f6f4e', // Sage spruce
  '#5b8f74', // Light frosted pine
  '#3b1d5a', // Dark plum tree
  '#6d4b8c', // Soft lavender tree
];

const TREE_LIGHT_SWATCHES = [
  '#4ade80', // Glowing green
  '#86efac', // Soft mint
  '#a855f7', // Glowing purple
  '#d8b4fe', // Pastel lilac
  '#10b981', // Emerald
  '#ffe39d', // Warm gold
];

const WALL_SWATCHES = [
  '#1f2d28', // Deep pine green
  '#24192e', // Midnight plum
  '#182233', // Winter navy
  '#262629', // Charcoal slate
  '#2f221b', // Warm walnut
  '#385247', // Sage spruce
  '#473859', // Dusty violet
  '#3d2124', // Hearth burgundy
];

const CURTAIN_SWATCHES = [
  '#2e1f2c', // Velvet plum
  '#1c382c', // Deep evergreen
  '#3b1d5a', // Royal purple
  '#1a273d', // Midnight blue
  '#5c1f28', // Crimson velvet
  '#6b557a', // Soft lavender
  '#4e5d52', // Muted sage
  '#d9ccb8', // Warm linen
];

const PALETTE_PRESETS: ReadonlyArray<{
  label: string;
  values: Partial<GiftConfig>;
}> = [
  {
    label: 'Emerald & Purple',
    values: {
      boxColor: '#5b2c6f',
      lidColor: '#4a235a',
      ribbonColor: '#4ade80',
      ropeColor: '#c4b5fd',
      wallColor: '#1f2d28',
      curtainColor: '#2e1f2c',
      treeFoliageColor: '#1b412e',
      treeLightColorA: '#4ade80',
      treeLightColorB: '#a855f7',
      treeOrnamentColorA: '#9333ea',
      treeOrnamentColorB: '#22c55e',
      treeStarColor: '#e9d5ff',
    },
  },
  {
    label: 'Lavender & Mint',
    values: {
      boxColor: '#c4b5fd',
      lidColor: '#a78bfa',
      ribbonColor: '#86efac',
      ropeColor: '#f5ecdd',
      wallColor: '#473859',
      curtainColor: '#6b557a',
      treeFoliageColor: '#4f7c66',
      treeLightColorA: '#86efac',
      treeLightColorB: '#d8b4fe',
      treeOrnamentColorA: '#c084fc',
      treeOrnamentColorB: '#6ee7b7',
      treeStarColor: '#f3e8ff',
    },
  },
  {
    label: 'Deep Plum & Pine',
    values: {
      boxColor: '#3b1d5a',
      lidColor: '#2a1242',
      ribbonColor: '#16a34a',
      ropeColor: '#a78bfa',
      wallColor: '#24192e',
      curtainColor: '#3b1d5a',
      treeFoliageColor: '#143825',
      treeLightColorA: '#22c55e',
      treeLightColorB: '#9333ea',
      treeOrnamentColorA: '#6b21a8',
      treeOrnamentColorB: '#15803d',
      treeStarColor: '#c4b5fd',
    },
  },
  {
    label: 'Classic Holly & Gold',
    values: {
      boxColor: '#8e1f2b',
      lidColor: '#781822',
      ribbonColor: '#d4a24e',
      ropeColor: '#e3bd6f',
      wallColor: '#2f221b',
      curtainColor: '#5c1f28',
      treeFoliageColor: '#1b412e',
      treeLightColorA: '#ffe39d',
      treeLightColorB: '#ffbd69',
      treeOrnamentColorA: '#a41f2a',
      treeOrnamentColorB: '#d8a64e',
      treeStarColor: '#f2cb6c',
    },
  },
  {
    label: 'Frosted Winter Blue',
    values: {
      boxColor: '#243b55',
      lidColor: '#1c2f45',
      ribbonColor: '#d9ccb8',
      ropeColor: '#a8c6e8',
      wallColor: '#182233',
      curtainColor: '#1a273d',
      treeFoliageColor: '#284b52',
      treeLightColorA: '#d8ebff',
      treeLightColorB: '#ffe3b3',
      treeOrnamentColorA: '#8fb4dc',
      treeOrnamentColorB: '#e6d8c3',
      treeStarColor: '#eef5ff',
    },
  },
];

function ColorControl({
  label,
  value,
  swatches,
  onChange,
}: {
  label: string;
  value: string;
  swatches: string[];
  onChange: (hex: string) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-[#d6c5af] mb-2">{label}</label>
      <div className="flex items-center gap-2 flex-wrap">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-8 h-8 rounded bg-transparent border border-[#f5e7d2]/20 cursor-pointer shrink-0"
        />
        <div className="flex items-center gap-1.5 flex-wrap">
          {swatches.map((hex) => (
            <button
              key={hex}
              type="button"
              aria-label={`Set ${label} to ${hex}`}
              onClick={() => onChange(hex)}
              className={`w-5 h-5 rounded-full border transition-transform hover:scale-110 ${
                value.toLowerCase() === hex.toLowerCase()
                  ? 'border-white ring-1 ring-[#d4a24e]'
                  : 'border-white/25'
              }`}
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

async function compressImageFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Invalid image file'));
    image.src = dataUrl;
  });

  const maxSide = 960;
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.82);
}

export function DeveloperSettingsModal({
  open,
  config,
  token,
  onTokenChange,
  onDraftChange,
  onSaved,
  onClose,
}: DeveloperSettingsModalProps) {
  const [authStatus, setAuthStatus] = useState<'loading' | 'setup' | 'login'>('loading');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [draft, setDraft] = useState<GiftConfig>(config);
  const [activeTab, setActiveTab] = useState<'gift' | 'tree' | 'letter' | 'photos'>('gift');
  const [newPhotoUrl, setNewPhotoUrl] = useState('');
  const [newPhotoCaption, setNewPhotoCaption] = useState('');
  const [paintingUrlInput, setPaintingUrlInput] = useState('');
  const [saveBusy, setSaveBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(config);
    setStatusMsg(null);
    setAuthError('');
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open]);

  // Check server auth mode whenever modal opens unauthenticated
  useEffect(() => {
    if (!open || token) return;
    let active = true;
    setAuthStatus('loading');
    fetch('/api/auth', { cache: 'no-store' })
      .then((res) => res.json() as Promise<{ needsSetup?: boolean }>)
      .then((data) => {
        if (!active) return;
        setAuthStatus(data.needsSetup ? 'setup' : 'login');
      })
      .catch(() => {
        if (active) setAuthStatus('login');
      });
    return () => {
      active = false;
    };
  }, [open, token]);

  if (!open) return null;

  const updateField = <K extends keyof GiftConfig>(key: K, value: GiftConfig[K]) => {
    const next = { ...draft, [key]: value };
    setDraft(next);
    onDraftChange(next);
    setStatusMsg(null);
  };

  const applyPreset = (values: Partial<GiftConfig>) => {
    const next = { ...draft, ...values };
    setDraft(next);
    onDraftChange(next);
    setStatusMsg(null);
  };

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (authStatus === 'setup' && password !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password,
          action: authStatus === 'setup' ? 'setup' : 'login',
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        error?: string;
        needsSetup?: boolean;
        message?: string;
      };
      if (!res.ok) {
        if (data.needsSetup) setAuthStatus('setup');
        setAuthError(data.error || 'Authentication failed.');
        return;
      }
      if (!data.token) {
        setAuthError(data.message || 'Please configure SESSION_SECRET on the server.');
        return;
      }
      setPassword('');
      setConfirmPassword('');
      onTokenChange(data.token);
    } catch {
      setAuthError('Could not reach the authentication API.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      const added: PolaroidPhoto[] = [];
      for (let i = 0; i < Math.min(files.length, 8); i++) {
        const compressed = await compressImageFile(files[i]);
        added.push({
          id: `upload-${Date.now()}-${i}`,
          url: compressed,
          caption: files[i].name.replace(/\.[^.]+$/, '').slice(0, 42),
        });
      }
      updateField('photos', [...draft.photos, ...added].slice(0, 24));
    } catch {
      setStatusMsg({ type: 'error', text: 'One of the image files could not be processed.' });
    }
    e.target.value = '';
  };

  const handlePaintingUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      updateField('paintingUrl', compressed);
    } catch {
      setStatusMsg({ type: 'error', text: 'Could not process the selected painting image.' });
    }
    e.target.value = '';
  };

  const handleApplyPaintingUrl = () => {
    const trimmed = paintingUrlInput.trim();
    if (!isValidPaintingUrl(trimmed)) {
      setStatusMsg({
        type: 'error',
        text: 'Enter a valid https:// or http:// image URL for the painting.',
      });
      return;
    }
    updateField('paintingUrl', trimmed);
    setPaintingUrlInput('');
  };

  const handleAddUrlPhoto = () => {
    const trimmed = newPhotoUrl.trim();
    if (!isValidPhotoUrl(trimmed)) {
      setStatusMsg({
        type: 'error',
        text: 'Enter a valid https:// or http:// image URL.',
      });
      return;
    }
    const nextPhoto: PolaroidPhoto = {
      id: `url-${Date.now()}`,
      url: trimmed,
      caption: newPhotoCaption.trim().slice(0, 120) || 'Holiday Memory',
    };
    updateField('photos', [...draft.photos, nextPhoto].slice(0, 24));
    setNewPhotoUrl('');
    setNewPhotoCaption('');
    setStatusMsg(null);
  };

  const movePhoto = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.photos.length) return;
    const copy = [...draft.photos];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    updateField('photos', copy);
  };

  const removePhoto = (idx: number) => {
    const copy = draft.photos.filter((_, i) => i !== idx);
    updateField('photos', copy);
  };

  const handleSave = async () => {
    if (!token) return;
    setSaveBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(draft),
      });
      const data = (await res.json()) as GiftConfig & { error?: string };
      if (res.status === 401) {
        onTokenChange(null);
        setAuthError('Your session expired. Please sign in again.');
        return;
      }
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: data.error || 'Could not save configuration.' });
        return;
      }
      setDraft(data);
      onSaved(data);
      setStatusMsg({
        type: 'ok',
        text: `Published globally · Version ${data.version}`,
      });
    } catch {
      setStatusMsg({ type: 'error', text: 'Network error while saving changes.' });
    } finally {
      setSaveBusy(false);
    }
  };

  const wordCount = draft.letterBody.trim()
    ? draft.letterBody.trim().split(/\s+/).length
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/76"
      role="dialog"
      aria-modal="true"
      aria-label="Developer Settings"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-xl bg-[#1a130f] text-[#faf4ea] border border-[#f5e7d2]/15 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#f5e7d2]/12">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#faf4ea]">
              Developer Settings
            </h2>
            <p className="text-xs text-[#b8a58f] mt-0.5 tabular-nums">
              {token
                ? `Global Config · Version ${draft.version}`
                : 'Protected customization console'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {token && (
              <button
                type="button"
                onClick={() => onTokenChange(null)}
                className="h-9 px-3 flex items-center gap-1.5 rounded-lg text-xs text-[#d6c5af] hover:bg-[#2a1f19] transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Developer Settings"
              className="w-9 h-9 flex items-center justify-center rounded-lg text-[#d6c5af] hover:bg-[#2a1f19] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Auth Gate */}
        {!token ? (
          <form onSubmit={handleAuthSubmit} className="p-7 sm:p-9 max-w-md mx-auto w-full">
            <div className="flex items-center gap-2.5 mb-3 text-[#d4a24e]">
              <Lock className="w-5 h-5" />
              <h3 className="font-display text-lg text-[#faf4ea]">
                {authStatus === 'setup' ? 'Set Up Admin Password' : 'Admin Sign In'}
              </h3>
            </div>
            <p className="text-sm text-[#c2b09a] leading-relaxed mb-6">
              {authStatus === 'setup'
                ? 'No server password is configured yet. Create your admin password below to lock Developer Settings. When deploying to Cloudflare Pages, you can also set ADMIN_PASSWORD as a secret.'
                : 'Enter the server-verified admin password to customize and publish global changes for every visitor.'}
            </p>

            {authStatus === 'loading' ? (
              <p className="text-sm text-[#b8a58f]">Checking authentication status…</p>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#d6c5af] mb-1.5">
                    {authStatus === 'setup' ? 'New Password (min 8 characters)' : 'Admin Password'}
                  </label>
                  <input
                    type="password"
                    required
                    autoFocus
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#120d0a] border border-[#f5e7d2]/18 text-sm text-[#faf4ea] focus:outline-none focus:border-[#d4a24e]"
                  />
                </div>
                {authStatus === 'setup' && (
                  <div>
                    <label className="block text-xs font-medium text-[#d6c5af] mb-1.5">
                      Confirm Password
                    </label>
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm password"
                      className="w-full h-11 px-3.5 rounded-lg bg-[#120d0a] border border-[#f5e7d2]/18 text-sm text-[#faf4ea] focus:outline-none focus:border-[#d4a24e]"
                    />
                  </div>
                )}
                {authError && (
                  <p className="text-xs text-[#f09096]" role="alert">
                    {authError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full h-11 rounded-lg bg-[#8f242c] hover:bg-[#a62c35] disabled:opacity-60 text-sm font-medium text-[#faf4ea] transition-colors"
                >
                  {authBusy
                    ? 'Verifying…'
                    : authStatus === 'setup'
                    ? 'Set Password & Unlock'
                    : 'Unlock Settings'}
                </button>
              </div>
            )}
          </form>
        ) : (
          <>
            {/* Tabs */}
            <div className="flex items-center gap-1 px-6 pt-3 pb-0 border-b border-[#f5e7d2]/12 overflow-x-auto">
              {(
                [
                  ['gift', 'Gift & Box'],
                  ['tree', 'Room & Tree'],
                  ['letter', 'Letter'],
                  ['photos', `Photo Strip (${draft.photos.length})`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`px-4 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === id
                      ? 'border-[#d4a24e] text-[#faf4ea]'
                      : 'border-transparent text-[#a8957e] hover:text-[#faf4ea]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="hearth-scroll flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {activeTab === 'gift' && (
                <div className="space-y-6">
                  {/* Optional Top-Left Title (blank keeps it completely hidden) */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium text-[#d6c5af]">
                        Top-Left Title (leave blank to hide)
                      </label>
                      <span className="text-xs text-[#9c8974] tabular-nums">
                        {draft.siteTitle.length}/64
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={64}
                      value={draft.siteTitle}
                      onChange={(e) => updateField('siteTitle', e.target.value)}
                      placeholder="Optional custom title…"
                      className="w-full h-10 px-3 rounded-lg bg-[#120d0a] border border-[#f5e7d2]/18 text-sm text-[#faf4ea] focus:outline-none focus:border-[#d4a24e]"
                    />
                  </div>

                  {/* Recipient & Sender */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#d6c5af] mb-1.5">
                        Recipient Label
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={draft.recipientLabel}
                        onChange={(e) => updateField('recipientLabel', e.target.value)}
                        className="w-full h-10 px-3 rounded-lg bg-[#120d0a] border border-[#f5e7d2]/18 text-sm text-[#faf4ea] focus:outline-none focus:border-[#d4a24e]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#d6c5af] mb-1.5">
                        Sender Label
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={draft.senderLabel}
                        onChange={(e) => updateField('senderLabel', e.target.value)}
                        className="w-full h-10 px-3 rounded-lg bg-[#120d0a] border border-[#f5e7d2]/18 text-sm text-[#faf4ea] focus:outline-none focus:border-[#d4a24e]"
                      />
                    </div>
                  </div>

                  {/* 3D Gift Item Selector */}
                  <div>
                    <label className="block text-xs font-medium text-[#d6c5af] mb-2">
                      3D Keepsake Gift Item
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {GIFT_ITEM_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => updateField('giftType', opt.value)}
                          className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors ${
                            draft.giftType === opt.value
                              ? 'bg-[#2c211a] border-[#d4a24e] text-[#faf4ea]'
                              : 'bg-[#140e0b] border-[#f5e7d2]/12 text-[#c9b8a3] hover:border-[#f5e7d2]/30'
                          }`}
                        >
                          <div className="text-sm font-medium">{opt.label}</div>
                          <div className="text-xs text-[#9c8974] mt-0.5">{opt.subtitle}</div>
                        </button>
                      ))}
                    </div>
                    {draft.giftType === 'custom' && (
                      <div className="mt-3">
                        <label className="block text-xs font-medium text-[#d6c5af] mb-1.5">
                          Engraved Plaque Label Text
                        </label>
                        <input
                          type="text"
                          maxLength={48}
                          value={draft.customGiftLabel}
                          onChange={(e) => updateField('customGiftLabel', e.target.value)}
                          className="w-full h-10 px-3 rounded-lg bg-[#120d0a] border border-[#f5e7d2]/18 text-sm text-[#faf4ea] focus:outline-none focus:border-[#d4a24e]"
                        />
                      </div>
                    )}
                  </div>

                  {/* Quick Purple & Green / Classic Palette Presets */}
                  <div>
                    <label className="block text-xs font-medium text-[#d6c5af] mb-2">
                      Quick Theme Palettes (Light or Dark)
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {PALETTE_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => applyPreset(preset.values)}
                          className="h-9 px-3 flex items-center gap-2 rounded-lg bg-[#140e0b] border border-[#f5e7d2]/16 hover:border-[#d4a24e] text-xs font-medium text-[#efe2ce] transition-colors whitespace-nowrap"
                        >
                          <span className="flex -space-x-1">
                            <span
                              className="w-3 h-3 rounded-full border border-black/40"
                              style={{ backgroundColor: preset.values.boxColor }}
                            />
                            <span
                              className="w-3 h-3 rounded-full border border-black/40"
                              style={{ backgroundColor: preset.values.ribbonColor }}
                            />
                          </span>
                          <span>{preset.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Editable tiny describing caption shown below screen when 3D gift item is clicked */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium text-[#d6c5af]">
                        Gift Caption Paragraph (no backdrop, shown below screen on click)
                      </label>
                      <span className="text-xs text-[#9c8974] tabular-nums">
                        {draft.giftCaption.length}/600
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      maxLength={600}
                      value={draft.giftCaption}
                      onChange={(e) => updateField('giftCaption', e.target.value)}
                      placeholder="Describe what makes this keepsake special…"
                      className="hearth-scroll w-full p-3 rounded-lg bg-[#120d0a] border border-[#f5e7d2]/18 text-sm leading-relaxed text-[#faf4ea] focus:outline-none focus:border-[#d4a24e] resize-y"
                    />
                  </div>

                  {/* Editable Box Description Paragraph shown when open gift box is inspected */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium text-[#d6c5af]">
                        Gift Box Description (shown when open box is clicked/inspected)
                      </label>
                      <span className="text-xs text-[#9c8974] tabular-nums">
                        {draft.boxCaption.length}/600
                      </span>
                    </div>
                    <textarea
                      rows={2}
                      maxLength={600}
                      value={draft.boxCaption}
                      onChange={(e) => updateField('boxCaption', e.target.value)}
                      placeholder="Describe what makes this wrapped box special…"
                      className="hearth-scroll w-full p-3 rounded-lg bg-[#120d0a] border border-[#f5e7d2]/18 text-sm leading-relaxed text-[#faf4ea] focus:outline-none focus:border-[#d4a24e] resize-y"
                    />
                  </div>

                  {/* Box, Lid, Ribbon & Rope Colors */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-[#f5e7d2]/12">
                    <ColorControl
                      label="Box Wrap Color"
                      value={draft.boxColor}
                      swatches={BOX_SWATCHES}
                      onChange={(hex) => updateField('boxColor', hex)}
                    />
                    <ColorControl
                      label="Lid Color"
                      value={draft.lidColor}
                      swatches={BOX_SWATCHES}
                      onChange={(hex) => updateField('lidColor', hex)}
                    />
                    <ColorControl
                      label="Ribbon & Bow Color"
                      value={draft.ribbonColor}
                      swatches={RIBBON_SWATCHES}
                      onChange={(hex) => updateField('ribbonColor', hex)}
                    />
                    <ColorControl
                      label="Tying Rope Color"
                      value={draft.ropeColor}
                      swatches={RIBBON_SWATCHES}
                      onChange={(hex) => updateField('ropeColor', hex)}
                    />
                  </div>

                  {/* Audio & Snow Toggles */}
                  <div className="flex flex-wrap gap-6 pt-2 border-t border-[#f5e7d2]/12">
                    <label className="flex items-center gap-2.5 text-sm text-[#e6dac8] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.audioEnabledByDefault}
                        onChange={(e) => updateField('audioEnabledByDefault', e.target.checked)}
                        className="w-4 h-4 accent-[#d4a24e]"
                      />
                      <span>Play Jingle Bells on first interaction</span>
                    </label>
                    <label className="flex items-center gap-2.5 text-sm text-[#e6dac8] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.snowEnabled}
                        onChange={(e) => updateField('snowEnabled', e.target.checked)}
                        className="w-4 h-4 accent-[#d4a24e]"
                      />
                      <span>Show falling 3D snow particles</span>
                    </label>
                  </div>
                </div>
              )}

              {activeTab === 'tree' && (
                <div className="space-y-6">
                  <p className="text-xs text-[#b8a58f] leading-relaxed">
                    Customize the 3D Christmas tree live in the room behind the gift box—pick light
                    or dark greens, purples, or any custom hex shade.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <ColorControl
                      label="Tree Foliage Color"
                      value={draft.treeFoliageColor}
                      swatches={FOLIAGE_SWATCHES}
                      onChange={(hex) => updateField('treeFoliageColor', hex)}
                    />
                    <ColorControl
                      label="Star Topper Color"
                      value={draft.treeStarColor}
                      swatches={TREE_LIGHT_SWATCHES}
                      onChange={(hex) => updateField('treeStarColor', hex)}
                    />
                    <ColorControl
                      label="Glowing Lights (Color A)"
                      value={draft.treeLightColorA}
                      swatches={TREE_LIGHT_SWATCHES}
                      onChange={(hex) => updateField('treeLightColorA', hex)}
                    />
                    <ColorControl
                      label="Glowing Lights (Color B)"
                      value={draft.treeLightColorB}
                      swatches={TREE_LIGHT_SWATCHES}
                      onChange={(hex) => updateField('treeLightColorB', hex)}
                    />
                    <ColorControl
                      label="Ornaments (Color A)"
                      value={draft.treeOrnamentColorA}
                      swatches={RIBBON_SWATCHES}
                      onChange={(hex) => updateField('treeOrnamentColorA', hex)}
                    />
                    <ColorControl
                      label="Ornaments (Color B)"
                      value={draft.treeOrnamentColorB}
                      swatches={RIBBON_SWATCHES}
                      onChange={(hex) => updateField('treeOrnamentColorB', hex)}
                    />
                  </div>

                  {/* Room Wall & Curtain Theme Colors */}
                  <div className="pt-5 border-t border-[#f5e7d2]/12 space-y-4">
                    <div>
                      <h3 className="text-sm font-medium text-[#faf4ea]">Room Theme Colors</h3>
                      <p className="text-xs text-[#b8a58f] mt-0.5">
                        Customize the cabin plaster walls and velvet window curtains live.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <ColorControl
                        label="Room Wall Color"
                        value={draft.wallColor}
                        swatches={WALL_SWATCHES}
                        onChange={(hex) => updateField('wallColor', hex)}
                      />
                      <ColorControl
                        label="Window Curtain Color"
                        value={draft.curtainColor}
                        swatches={CURTAIN_SWATCHES}
                        onChange={(hex) => updateField('curtainColor', hex)}
                      />
                    </div>
                  </div>

                  {/* Pet Cat Coat Variant */}
                  <div className="pt-5 border-t border-[#f5e7d2]/12 space-y-3">
                    <div>
                      <h3 className="text-sm font-medium text-[#faf4ea]">Pet Cat Coat Variant</h3>
                      <p className="text-xs text-[#b8a58f] mt-0.5">
                        Change your companion cat&apos;s fur coat, stripes, and eye colors live in the scene.
                      </p>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {CAT_VARIANT_OPTIONS.map((opt) => {
                        const active = draft.catVariant === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => updateField('catVariant', opt.value)}
                            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-left transition-colors ${
                              active
                                ? 'bg-[#2c211a] border-[#d4a24e] text-[#faf4ea]'
                                : 'bg-[#140e0b] border-[#f5e7d2]/12 text-[#c9b8a3] hover:border-[#f5e7d2]/30'
                            }`}
                          >
                            <span className="flex -space-x-1 shrink-0">
                              <span
                                className="w-4 h-4 rounded-full border border-black/40"
                                style={{ backgroundColor: opt.body }}
                              />
                              <span
                                className="w-3 h-3 rounded-full border border-black/40 self-end"
                                style={{ backgroundColor: opt.stripe }}
                              />
                            </span>
                            <span className="text-xs font-medium truncate">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Customizable Chimney Painting above the Fireplace */}
                  <div className="pt-5 border-t border-[#f5e7d2]/12 space-y-4">
                    <div>
                      <h3 className="text-sm font-medium text-[#faf4ea]">
                        Fireplace Chimney Painting
                      </h3>
                      <p className="text-xs text-[#b8a58f] mt-0.5">
                        Swap the framed oil painting hanging above the mantle with a built-in scene,
                        your own uploaded artwork, or an HTTPS image URL.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {PAINTING_PRESET_OPTIONS.map((opt) => {
                        const active = draft.paintingUrl === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => updateField('paintingUrl', opt.value)}
                            className={`rounded-lg overflow-hidden border text-left transition-colors ${
                              active
                                ? 'border-[#d4a24e] bg-[#2c211a]'
                                : 'border-[#f5e7d2]/12 bg-[#140e0b] hover:border-[#f5e7d2]/30'
                            }`}
                          >
                            <img
                              src={resolvePaintingDataUrl(opt.value)}
                              alt={opt.label}
                              className="w-full h-16 object-cover bg-[#1d1511]"
                            />
                            <div className="p-2">
                              <div className="text-xs font-medium text-[#faf4ea] truncate">
                                {opt.label}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="h-10 px-4 inline-flex items-center justify-center gap-2 rounded-lg bg-[#2a1f19] border border-[#f5e7d2]/18 text-xs font-medium text-[#faf4ea] hover:bg-[#382921] transition-colors cursor-pointer">
                        <ImagePlus className="w-4 h-4 text-[#d4a24e]" />
                        <span>Upload Painting Image</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handlePaintingUpload}
                          className="hidden"
                        />
                      </label>

                      <div className="flex gap-2">
                        <input
                          type="url"
                          value={paintingUrlInput}
                          onChange={(e) => setPaintingUrlInput(e.target.value)}
                          placeholder="https://example.com/art.jpg"
                          className="flex-1 min-w-0 h-10 px-3 rounded-lg bg-[#120d0a] border border-[#f5e7d2]/18 text-xs text-[#faf4ea] focus:outline-none focus:border-[#d4a24e]"
                        />
                        <button
                          type="button"
                          onClick={handleApplyPaintingUrl}
                          className="h-10 px-3 rounded-lg bg-[#8f242c] hover:bg-[#a62c35] text-xs font-medium text-[#faf4ea] whitespace-nowrap shrink-0"
                        >
                          Use
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Customizable Fireplace Description & Outdoor Carved Sign Text */}
                  <div className="pt-5 border-t border-[#f5e7d2]/12 space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-medium text-[#d6c5af]">
                          Fireplace Description (shown when fireplace is clicked)
                        </label>
                        <span className="text-xs text-[#9c8974] tabular-nums">
                          {draft.fireplaceCaption.length}/600
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        maxLength={600}
                        value={draft.fireplaceCaption}
                        onChange={(e) => updateField('fireplaceCaption', e.target.value)}
                        placeholder="Write a warm note shown when someone clicks the fireplace…"
                        className="hearth-scroll w-full p-3 rounded-lg bg-[#120d0a] border border-[#f5e7d2]/18 text-sm leading-relaxed text-[#faf4ea] focus:outline-none focus:border-[#d4a24e] resize-y"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-medium text-[#d6c5af]">
                          Fireplace Painting Description (shown when painting is clicked)
                        </label>
                        <span className="text-xs text-[#9c8974] tabular-nums">
                          {draft.paintingCaption.length}/600
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        maxLength={600}
                        value={draft.paintingCaption}
                        onChange={(e) => updateField('paintingCaption', e.target.value)}
                        placeholder="Write a note about the painting above the mantle…"
                        className="hearth-scroll w-full p-3 rounded-lg bg-[#120d0a] border border-[#f5e7d2]/18 text-sm leading-relaxed text-[#faf4ea] focus:outline-none focus:border-[#d4a24e] resize-y"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-medium text-[#d6c5af]">
                          Sleeping Cat Description (shown on first click while cat sleeps in box)
                        </label>
                        <span className="text-xs text-[#9c8974] tabular-nums">
                          {draft.catCaption.length}/600
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        maxLength={600}
                        value={draft.catCaption}
                        onChange={(e) => updateField('catCaption', e.target.value)}
                        placeholder="Write a cozy caption for the sleeping cat…"
                        className="hearth-scroll w-full p-3 rounded-lg bg-[#120d0a] border border-[#f5e7d2]/18 text-sm leading-relaxed text-[#faf4ea] focus:outline-none focus:border-[#d4a24e] resize-y"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-medium text-[#d6c5af]">
                          Outdoor Porch Carved Wood Sign Text
                        </label>
                        <span className="text-xs text-[#9c8974] tabular-nums">
                          {draft.outdoorSignText.length}/42
                        </span>
                      </div>
                      <input
                        type="text"
                        maxLength={42}
                        value={draft.outdoorSignText}
                        onChange={(e) => updateField('outdoorSignText', e.target.value)}
                        placeholder="-lloyd was here"
                        className="w-full h-10 px-3 rounded-lg bg-[#120d0a] border border-[#f5e7d2]/18 text-sm text-[#faf4ea] focus:outline-none focus:border-[#d4a24e]"
                      />
                      <p className="text-[11px] text-[#9c8974] mt-1">
                        Carved live into the wooden sign on the right porch post—visitors glide up to read it when stepping outside.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'letter' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#d6c5af] mb-1.5">
                      Letter Title
                    </label>
                    <input
                      type="text"
                      maxLength={140}
                      value={draft.letterTitle}
                      onChange={(e) => updateField('letterTitle', e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-[#120d0a] border border-[#f5e7d2]/18 text-sm text-[#faf4ea] focus:outline-none focus:border-[#d4a24e]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium text-[#d6c5af]">
                        Letter Body (no word limit)
                      </label>
                      <span className="text-xs text-[#9c8974] tabular-nums">
                        {wordCount} words
                      </span>
                    </div>
                    <textarea
                      rows={13}
                      value={draft.letterBody}
                      onChange={(e) => updateField('letterBody', e.target.value)}
                      placeholder="Write as much as you like…"
                      className="hearth-scroll w-full p-3.5 rounded-lg bg-[#120d0a] border border-[#f5e7d2]/18 text-sm leading-relaxed text-[#faf4ea] focus:outline-none focus:border-[#d4a24e] resize-y"
                    />
                  </div>
                </div>
              )}

              {activeTab === 'photos' && (
                <div className="space-y-5">
                  {/* Upload + Add URL controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 border-b border-[#f5e7d2]/12">
                    <div>
                      <p className="text-xs font-medium text-[#d6c5af] mb-2">
                        Upload Photos (auto-compressed)
                      </p>
                      <label className="h-10 px-4 inline-flex items-center gap-2 rounded-lg bg-[#2a1f19] border border-[#f5e7d2]/18 text-xs font-medium text-[#faf4ea] hover:bg-[#382921] transition-colors cursor-pointer">
                        <ImagePlus className="w-4 h-4 text-[#d4a24e]" />
                        <span>Choose Image Files</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          multiple
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[#d6c5af]">Or Add Image URL</p>
                      <div className="flex gap-2">
                        <input
                          type="url"
                          value={newPhotoUrl}
                          onChange={(e) => setNewPhotoUrl(e.target.value)}
                          placeholder="https://example.com/photo.jpg"
                          className="flex-1 min-w-0 h-10 px-3 rounded-lg bg-[#120d0a] border border-[#f5e7d2]/18 text-xs text-[#faf4ea] focus:outline-none focus:border-[#d4a24e]"
                        />
                        <button
                          type="button"
                          onClick={handleAddUrlPhoto}
                          className="h-10 px-3.5 rounded-lg bg-[#8f242c] hover:bg-[#a62c35] text-xs font-medium text-[#faf4ea] whitespace-nowrap shrink-0"
                        >
                          Add
                        </button>
                      </div>
                      <input
                        type="text"
                        maxLength={120}
                        value={newPhotoCaption}
                        onChange={(e) => setNewPhotoCaption(e.target.value)}
                        placeholder="Optional caption for URL photo"
                        className="w-full h-9 px-3 rounded-lg bg-[#120d0a] border border-[#f5e7d2]/12 text-xs text-[#faf4ea] focus:outline-none focus:border-[#d4a24e]"
                      />
                    </div>
                  </div>

                  {/* Current Photo Strip List */}
                  {draft.photos.length === 0 ? (
                    <p className="text-sm text-[#a8957e]">
                      No photos attached yet. Upload files or add an HTTPS image URL above.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {draft.photos.map((photo, idx) => (
                        <div
                          key={photo.id}
                          className="flex items-center gap-3 p-2.5 rounded-lg bg-[#120d0a] border border-[#f5e7d2]/12"
                        >
                          <img
                            src={resolvePolaroidDataUrl(photo.url)}
                            alt={photo.caption}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded object-cover shrink-0 bg-[#261b15]"
                          />
                          <input
                            type="text"
                            maxLength={120}
                            value={photo.caption}
                            onChange={(e) => {
                              const next = draft.photos.map((p, i) =>
                                i === idx ? { ...p, caption: e.target.value } : p,
                              );
                              updateField('photos', next);
                            }}
                            placeholder="Photo caption"
                            className="flex-1 min-w-0 h-9 px-2.5 rounded bg-[#1d1511] border border-[#f5e7d2]/12 text-xs text-[#faf4ea] focus:outline-none focus:border-[#d4a24e]"
                          />
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label="Move photo up"
                              onClick={() => movePhoto(idx, -1)}
                              disabled={idx === 0}
                              className="w-8 h-8 flex items-center justify-center rounded text-[#cbbba6] hover:bg-[#2a1f19] disabled:opacity-30"
                            >
                              <ArrowUp className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label="Move photo down"
                              onClick={() => movePhoto(idx, 1)}
                              disabled={idx === draft.photos.length - 1}
                              className="w-8 h-8 flex items-center justify-center rounded text-[#cbbba6] hover:bg-[#2a1f19] disabled:opacity-30"
                            >
                              <ArrowDown className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label="Remove photo"
                              onClick={() => removePhoto(idx)}
                              className="w-8 h-8 flex items-center justify-center rounded text-[#e2898e] hover:bg-[#381c1e]"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-[#f5e7d2]/12 bg-[#16100d]">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    const reset = {
                      ...DEFAULT_GIFT_CONFIG,
                      version: draft.version,
                    };
                    setDraft(reset);
                    onDraftChange(reset);
                  }}
                  className="h-9 px-3 flex items-center gap-1.5 rounded-lg text-xs text-[#cbbba6] hover:bg-[#2a1f19] transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Defaults</span>
                </button>
                {statusMsg && (
                  <span
                    className={`text-xs truncate ${
                      statusMsg.type === 'ok' ? 'text-[#c9d6a1]' : 'text-[#f09096]'
                    }`}
                  >
                    {statusMsg.text}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleSave}
                disabled={saveBusy}
                className="h-10 px-5 flex items-center gap-2 rounded-lg bg-[#8f242c] hover:bg-[#a62c35] disabled:opacity-60 text-sm font-medium text-[#faf4ea] transition-colors whitespace-nowrap shrink-0"
              >
                <Save className="w-4 h-4" />
                <span>{saveBusy ? 'Publishing…' : 'Save & Publish'}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
