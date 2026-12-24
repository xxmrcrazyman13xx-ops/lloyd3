import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Cat,
  ChevronLeft,
  ChevronRight,
  DoorOpen,
  Flame,
  Gift,
  MailOpen,
  RotateCcw,
  SlidersHorizontal,
  Trees,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DEFAULT_GIFT_CONFIG,
  GIFT_ITEM_OPTIONS,
  type GiftConfig,
} from './shared/giftConfig';
import { ChristmasScene, type CameraPreset } from './scene/ChristmasScene';
import type { ExtractedState, KeepsakeId } from './scene/GiftBox3D';
import type { CatStateMode } from './scene/CatPet3D';
import {
  DEFAULT_EXPOSURE,
  QUALITY_PRESETS,
  detectDefaultQuality,
  type RenderQuality,
  type UnwrapStage,
} from './scene/constants';
import { isSoftwareWebGL } from './scene/glDetect';
import { jingleBells } from './audio/jingleBells';
import { LetterOverlay } from './components/LetterOverlay';
import { PhotoViewerOverlay } from './components/PhotoViewerOverlay';
import { DeveloperSettingsModal } from './components/DeveloperSettingsModal';

const INITIAL_EXTRACTED: ExtractedState = {
  gift: false,
  letter: false,
  photos: false,
};

export default function App() {
  const [config, setConfig] = useState<GiftConfig>(DEFAULT_GIFT_CONFIG);
  const [unwrapStage, setUnwrapStage] = useState<UnwrapStage>('wrapped');
  const [extracted, setExtracted] = useState<ExtractedState>(INITIAL_EXTRACTED);
  const [doorOpen, setDoorOpen] = useState(false);
  const [patioWalkToSnow, setPatioWalkToSnow] = useState(false);
  const [showReturnInsideBtn, setShowReturnInsideBtn] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('hero');
  const [autoTrackCat, setAutoTrackCat] = useState(false);
  const [railCollapsed, setRailCollapsed] = useState(true);

  const [letterOpen, setLetterOpen] = useState(false);
  const [photosOpen, setPhotosOpen] = useState(false);
  const [inspectedTarget, setInspectedTarget] = useState<
    'gift' | 'box' | 'fireplace' | 'painting' | 'cat_sleep' | null
  >(null);
  const [catWhisper, setCatWhisper] = useState('');
  const [devOpen, setDevOpen] = useState(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const zoomOutTimerRef = useRef<number | null>(null);
  const doorCloseTimerRef = useRef<number | null>(null);
  const snowWalkTimerRef = useRef<number | null>(null);
  const returnBtnTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (zoomOutTimerRef.current !== null) {
        window.clearTimeout(zoomOutTimerRef.current);
      }
      if (doorCloseTimerRef.current !== null) {
        window.clearTimeout(doorCloseTimerRef.current);
      }
      if (snowWalkTimerRef.current !== null) {
        window.clearTimeout(snowWalkTimerRef.current);
      }
      if (returnBtnTimerRef.current !== null) {
        window.clearTimeout(returnBtnTimerRef.current);
      }
    };
  }, []);

  const [audioMuted, setAudioMuted] = useState(false);
  const [audioStarted, setAudioStarted] = useState(false);

  const [quality, setQuality] = useState<RenderQuality>(() =>
    detectDefaultQuality(isSoftwareWebGL()),
  );
  const [exposure, setExposure] = useState<number>(DEFAULT_EXPOSURE);
  const [dofEnabled, setDofEnabled] = useState(false);
  const [opticsOpen, setOpticsOpen] = useState(false);

  const isRevealed = unwrapStage === 'revealed';
  const allExtracted = extracted.gift && extracted.letter && extracted.photos;

  const flashCatWhisper = useCallback((msg: string) => {
    setCatWhisper(msg);
  }, []);

  useEffect(() => {
    if (!catWhisper) return;
    const id = window.setTimeout(() => setCatWhisper(''), 2800);
    return () => window.clearTimeout(id);
  }, [catWhisper]);

  useEffect(() => {
    let active = true;
    fetch(`/api/config?v=${Date.now()}`, { cache: 'no-store' })
      .then((res) => (res.ok ? (res.json() as Promise<GiftConfig>) : null))
      .then((data) => {
        if (!active || !data) return;
        setConfig({ ...DEFAULT_GIFT_CONFIG, ...data });
        if (!data.audioEnabledByDefault) {
          setAudioMuted(true);
          jingleBells.setMuted(true);
        }
      })
      .catch(() => {
        // Keep instant defaults if API unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const t = config.siteTitle.trim();
    document.title = t ? `${t} — 3D Christmas Gift Experience` : '3D Christmas Gift Experience';
  }, [config.siteTitle]);

  useEffect(() => {
    if (audioStarted || !config.audioEnabledByDefault) return;
    const unlock = () => {
      if (!audioMuted) {
        jingleBells.start();
        setAudioStarted(true);
      }
      window.removeEventListener('pointerdown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, [audioStarted, audioMuted, config.audioEnabledByDefault]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.ctrlKey &&
        e.altKey &&
        e.shiftKey &&
        (e.key.toLowerCase() === 'd' || e.code === 'KeyD')
      ) {
        e.preventDefault();
        setDevOpen(true);
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || devOpen || letterOpen || photosOpen) {
        return;
      }
      if (e.key.toLowerCase() === 'h') {
        setRailCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [devOpen, letterOpen, photosOpen]);

  const unlockAudioChime = useCallback(
    (big = false) => {
      if (!audioMuted) {
        jingleBells.start();
        setAudioStarted(true);
        if (big) jingleBells.playOpenChime();
        else jingleBells.playSoftChime();
      }
    },
    [audioMuted],
  );

  const triggerMeow = useCallback(
    (style: 'happy' | 'curious' | 'sleepy', whisper: string) => {
      if (!audioMuted) {
        jingleBells.start();
        setAudioStarted(true);
        jingleBells.playMeow(style);
      }
      flashCatWhisper(whisper);
    },
    [audioMuted, flashCatWhisper],
  );

  const handleCatFocusRequest = useCallback(
    (mode: CatStateMode) => {
      if (zoomOutTimerRef.current !== null) {
        window.clearTimeout(zoomOutTimerRef.current);
        zoomOutTimerRef.current = null;
      }
      if (mode === 'box_sleep') {
        setAutoTrackCat(true);
        triggerMeow('sleepy', 'Mrrp… curling up on the box to sleep');
        // After the cat lands & settles on the flat box, smoothly zoom out to see the entire table & keepsakes!
        zoomOutTimerRef.current = window.setTimeout(() => {
          setAutoTrackCat(false);
          setCameraPreset('table_wide');
          zoomOutTimerRef.current = null;
        }, 1250);
      } else if (mode === 'patio_follow') {
        setAutoTrackCat(true);
        triggerMeow('happy', 'Meow! *following you outside onto the porch*');
      } else if (mode === 'patio_snow') {
        triggerMeow('happy', 'Mrrp! *trots out toward the snow under the moon*');
      } else if (mode === 'table_watch') {
        triggerMeow('curious', 'Meow! *jumps up onto the table to watch*');
      }
    },
    [triggerMeow],
  );

  const handleAdvanceUnwrap = useCallback(
    (nextStage?: UnwrapStage) => {
      setUnwrapStage((prev) => {
        const target =
          nextStage ??
          (prev === 'wrapped'
            ? 'untie_ribbon'
            : prev === 'untie_ribbon'
            ? 'fold_paper'
            : prev === 'fold_paper'
            ? 'lift_lid'
            : prev === 'lift_lid'
            ? 'revealed'
            : 'revealed');
        if (target === 'untie_ribbon') {
          setAutoTrackCat(false);
          unlockAudioChime(false);
          setCameraPreset('open');
        }
        if (target === 'lift_lid') {
          unlockAudioChime(true);
          setCameraPreset('open');
        }
        if (target === 'wrapped') {
          if (zoomOutTimerRef.current !== null) {
            window.clearTimeout(zoomOutTimerRef.current);
            zoomOutTimerRef.current = null;
          }
          setExtracted(INITIAL_EXTRACTED);
          setInspectedTarget(null);
          setAutoTrackCat(false);
          setCameraPreset('hero');
        }
        return target;
      });
    },
    [unlockAudioChime],
  );

  const handlePrimaryGiftButton = useCallback(() => {
    if (unwrapStage === 'wrapped') {
      handleAdvanceUnwrap('untie_ribbon');
    } else if (unwrapStage === 'revealed') {
      if (zoomOutTimerRef.current !== null) {
        window.clearTimeout(zoomOutTimerRef.current);
        zoomOutTimerRef.current = null;
      }
      setUnwrapStage('wrapped');
      setExtracted(INITIAL_EXTRACTED);
      setInspectedTarget(null);
      setAutoTrackCat(false);
      setCameraPreset('hero');
    }
  }, [unwrapStage, handleAdvanceUnwrap]);

  const handleExtractItem = useCallback(
    (item: KeepsakeId) => {
      unlockAudioChime(false);
      setExtracted((prev) => (prev[item] ? prev : { ...prev, [item]: true }));
    },
    [unlockAudioChime],
  );

  const isOutdoorPreset =
    cameraPreset === 'patio' || cameraPreset === 'patio_moon' || cameraPreset === 'patio_cat';

  const clearPatioTimers = useCallback(() => {
    if (doorCloseTimerRef.current !== null) {
      window.clearTimeout(doorCloseTimerRef.current);
      doorCloseTimerRef.current = null;
    }
    if (snowWalkTimerRef.current !== null) {
      window.clearTimeout(snowWalkTimerRef.current);
      snowWalkTimerRef.current = null;
    }
    if (returnBtnTimerRef.current !== null) {
      window.clearTimeout(returnBtnTimerRef.current);
      returnBtnTimerRef.current = null;
    }
  }, []);

  const handlePatioMoonReady = useCallback(() => {
    setShowReturnInsideBtn(true);
  }, []);

  const handleReturnInside = useCallback(() => {
    if (zoomOutTimerRef.current !== null) {
      window.clearTimeout(zoomOutTimerRef.current);
      zoomOutTimerRef.current = null;
    }
    clearPatioTimers();
    unlockAudioChime(false);
    setDoorOpen(false);
    setPatioWalkToSnow(false);
    setShowReturnInsideBtn(false);
    setInspectedTarget(null);
    setAutoTrackCat(false);
    setCameraPreset(allExtracted && isRevealed ? 'table_wide' : isRevealed ? 'open' : 'hero');
  }, [allExtracted, clearPatioTimers, isRevealed, unlockAudioChime]);

  // Clicking the 3D left patio door opens it while stepping outside, closes behind you, and clicking again returns inside!
  const handleToggleDoor = useCallback(() => {
    if (zoomOutTimerRef.current !== null) {
      window.clearTimeout(zoomOutTimerRef.current);
      zoomOutTimerRef.current = null;
    }
    clearPatioTimers();
    unlockAudioChime(false);
    setInspectedTarget(null);
    if (isOutdoorPreset) {
      handleReturnInside();
    } else {
      // Door opens strictly while going outside, closes behind you, then after viewing the sign the cat walks deep into the snow leaving paw prints!
      setPatioWalkToSnow(false);
      setShowReturnInsideBtn(false);
      setDoorOpen(true);
      setAutoTrackCat(true);
      setCameraPreset('patio');
      doorCloseTimerRef.current = window.setTimeout(() => {
        setDoorOpen(false);
        doorCloseTimerRef.current = null;
      }, 3200);
      snowWalkTimerRef.current = window.setTimeout(() => {
        setPatioWalkToSnow(true);
        snowWalkTimerRef.current = null;
      }, 5900);
      // Fallback guarantee that "Go back to inside?" appears even if the user manually orbits early
      returnBtnTimerRef.current = window.setTimeout(() => {
        setShowReturnInsideBtn(true);
        returnBtnTimerRef.current = null;
      }, 11500);
    }
  }, [clearPatioTimers, handleReturnInside, isOutdoorPreset, unlockAudioChime]);

  // Clicking the 3D Christmas tree inspects it up close; clicking it again returns smoothly to the table
  const handleClickTree = useCallback(() => {
    if (zoomOutTimerRef.current !== null) {
      window.clearTimeout(zoomOutTimerRef.current);
      zoomOutTimerRef.current = null;
    }
    if (snowWalkTimerRef.current !== null) {
      window.clearTimeout(snowWalkTimerRef.current);
      snowWalkTimerRef.current = null;
    }
    unlockAudioChime(false);
    setDoorOpen(false);
    setPatioWalkToSnow(false);
    setInspectedTarget(null);
    setAutoTrackCat(false);
    setCameraPreset((prev) =>
      prev === 'tree' ? (allExtracted && isRevealed ? 'table_wide' : isRevealed ? 'open' : 'hero') : 'tree',
    );
  }, [allExtracted, isRevealed, unlockAudioChime]);

  // Clicking the 3D fireplace inspects it with its description; clicking again returns smoothly to the table
  const handleClickFireplace = useCallback(() => {
    if (zoomOutTimerRef.current !== null) {
      window.clearTimeout(zoomOutTimerRef.current);
      zoomOutTimerRef.current = null;
    }
    unlockAudioChime(false);
    setDoorOpen(false);
    setAutoTrackCat(false);
    setCameraPreset((prev) => {
      const nextIsFireplace = prev !== 'fireplace';
      setInspectedTarget(nextIsFireplace ? 'fireplace' : null);
      if (nextIsFireplace) return 'fireplace';
      return allExtracted && isRevealed ? 'table_wide' : isRevealed ? 'open' : 'hero';
    });
  }, [allExtracted, isRevealed, unlockAudioChime]);

  // Clicking the painting above the fireplace zooms in with its description; clicking again returns to the table
  const handleClickPainting = useCallback(() => {
    if (zoomOutTimerRef.current !== null) {
      window.clearTimeout(zoomOutTimerRef.current);
      zoomOutTimerRef.current = null;
    }
    unlockAudioChime(false);
    setDoorOpen(false);
    setAutoTrackCat(false);
    setCameraPreset((prev) => {
      const nextIsPainting = prev !== 'painting';
      setInspectedTarget(nextIsPainting ? 'painting' : null);
      if (nextIsPainting) return 'painting';
      return allExtracted && isRevealed ? 'table_wide' : isRevealed ? 'open' : 'hero';
    });
  }, [allExtracted, isRevealed, unlockAudioChime]);

  const handlePetCat = useCallback(
    (mode: CatStateMode) => {
      if (zoomOutTimerRef.current !== null) {
        window.clearTimeout(zoomOutTimerRef.current);
        zoomOutTimerRef.current = null;
      }
      if (mode === 'box_sleep') {
        setDoorOpen(false);
        setAutoTrackCat(false);
        if (cameraPreset === 'cat_sleep' && inspectedTarget === 'cat_sleep') {
          // Second click on the sleeping cat: zoom smoothly back out to see the whole table!
          setInspectedTarget(null);
          setCameraPreset('table_wide');
        } else {
          // First click on the sleeping cat: look right at him and show his description
          setInspectedTarget('cat_sleep');
          setCameraPreset('cat_sleep');
          triggerMeow('sleepy', 'Purrr… *sleepy little meow on the open box*');
        }
        return;
      }
      if (mode === 'patio_snow') {
        setAutoTrackCat(false);
        if (cameraPreset === 'patio_cat') {
          // Second click on the cat in the snow: pull back behind the cat seeing the cat, paw prints, detailed moon & stars!
          setCameraPreset('patio_moon');
          triggerMeow('happy', 'Purrr… *back to stargazing with your cat*');
        } else {
          // First click on the cat in the snow: zoom in to pet & orbit around him 360°!
          setShowReturnInsideBtn(true);
          setCameraPreset('patio_cat');
          triggerMeow('happy', 'Meow! *drag 360° to admire & pet — tap again for the moon view*');
        }
        return;
      }
      setAutoTrackCat(true);
      if (mode === 'patio_follow') {
        triggerMeow('happy', 'Meow! *watching the moon right beside you*');
      } else if (mode === 'table_watch') {
        triggerMeow('curious', 'Mrow! *curious tail swish*');
      } else {
        triggerMeow('happy', 'Meow! *rubs against the rug*');
      }
    },
    [cameraPreset, inspectedTarget, triggerMeow],
  );

  const handleGoView = useCallback((preset: CameraPreset) => {
    clearPatioTimers();
    setDoorOpen(false);
    setPatioWalkToSnow(false);
    setShowReturnInsideBtn(false);
    setInspectedTarget(null);
    setAutoTrackCat(false);
    setCameraPreset(preset);
  }, [clearPatioTimers]);

  const handleToggleAudio = useCallback(() => {
    if (!audioStarted) {
      jingleBells.start();
      setAudioStarted(true);
      setAudioMuted(false);
      jingleBells.setMuted(false);
      return;
    }
    setAudioMuted((prev) => {
      const next = !prev;
      jingleBells.setMuted(next);
      return next;
    });
  }, [audioStarted]);

  const handleInspectLetter = useCallback(() => {
    unlockAudioChime(false);
    setAutoTrackCat(false);
    if (!extracted.letter && isRevealed) {
      setExtracted((p) => ({ ...p, letter: true }));
      return;
    }
    setLetterOpen(true);
  }, [extracted.letter, isRevealed, unlockAudioChime]);

  const handleInspectPhotos = useCallback(() => {
    unlockAudioChime(false);
    setAutoTrackCat(false);
    if (!extracted.photos && isRevealed) {
      setExtracted((p) => ({ ...p, photos: true }));
      return;
    }
    setPhotosOpen(true);
  }, [extracted.photos, isRevealed, unlockAudioChime]);

  const handleInspectGift = useCallback(() => {
    unlockAudioChime(false);
    setAutoTrackCat(false);
    if (!extracted.gift && isRevealed) {
      setExtracted((p) => ({ ...p, gift: true }));
      return;
    }
    setInspectedTarget((prev) => {
      const next = prev === 'gift' ? null : 'gift';
      setCameraPreset(next === 'gift' ? 'gift' : 'open');
      return next;
    });
  }, [extracted.gift, isRevealed, unlockAudioChime]);

  const handleInspectBox = useCallback(() => {
    unlockAudioChime(false);
    setAutoTrackCat(false);
    setInspectedTarget((prev) => {
      const next = prev === 'box' ? null : 'box';
      setCameraPreset(next === 'box' ? 'box' : 'open');
      return next;
    });
  }, [unlockAudioChime]);

  const activeGiftMeta =
    GIFT_ITEM_OPTIONS.find((o) => o.value === config.giftType) || GIFT_ITEM_OPTIONS[0];

  const activeCaptionText =
    inspectedTarget === 'gift'
      ? config.giftCaption
      : inspectedTarget === 'box'
      ? config.boxCaption
      : inspectedTarget === 'fireplace'
      ? config.fireplaceCaption
      : inspectedTarget === 'painting'
      ? config.paintingCaption
      : inspectedTarget === 'cat_sleep'
      ? config.catCaption
      : '';

  const stagePrompt =
    catWhisper ||
    (cameraPreset === 'patio_cat'
      ? 'Drag 360° around your cat — tap him again to return to the moon view'
      : cameraPreset === 'patio_moon'
      ? 'Tap your cat to view and pet him 360° up close'
      : cameraPreset === 'patio'
      ? 'Follow your cat out into the moonlit snow…'
      : cameraPreset === 'tree'
      ? 'Click the tree again to return to the table'
      : cameraPreset === 'fireplace'
      ? 'Click the fireplace again to return to the table'
      : cameraPreset === 'painting'
      ? 'Click the painting again to return to the table'
      : cameraPreset === 'cat_sleep'
      ? 'Click the sleeping cat again to zoom back out to the table'
      : unwrapStage === 'wrapped'
      ? 'Click the gift box to open it flat — click the fireplace, painting, tree, or door to explore'
      : unwrapStage === 'untie_ribbon' || unwrapStage === 'fold_paper' || unwrapStage === 'lift_lid'
      ? 'Opening the box flat & placing each keepsake out…'
      : !allExtracted
      ? 'Placing each keepsake on the table…'
      : 'Click any keepsake, the box, sleeping cat, fireplace, painting, tree, or door');

  const primaryBtnLabel =
    unwrapStage === 'wrapped'
      ? 'Unwrap'
      : unwrapStage === 'revealed'
      ? 'Re-Wrap'
      : 'Opening…';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b1018]">
      {/* Full-viewport 3D first-person holiday room canvas */}
      <ChristmasScene
        config={config}
        unwrapStage={unwrapStage}
        extracted={extracted}
        doorOpen={doorOpen}
        patioWalkToSnow={patioWalkToSnow}
        cameraPreset={cameraPreset}
        quality={quality}
        exposure={exposure}
        dofEnabled={dofEnabled}
        autoTrackCat={autoTrackCat}
        onAdvanceUnwrap={handleAdvanceUnwrap}
        onExtractItem={handleExtractItem}
        onToggleDoor={handleToggleDoor}
        onClickTree={handleClickTree}
        onClickFireplace={handleClickFireplace}
        onClickPainting={handleClickPainting}
        onPetCat={handlePetCat}
        onCatFocusRequest={handleCatFocusRequest}
        onPatioMoonReady={handlePatioMoonReady}
        onInspectBox={handleInspectBox}
        onInspectLetter={handleInspectLetter}
        onInspectPhotos={handleInspectPhotos}
        onInspectGift={handleInspectGift}
      />

      {/* Minimal top-left identity lockup (Hearth & Holly removed — title only shows when set in Developer Settings) */}
      <header className="pointer-events-none fixed top-5 left-5 sm:top-6 sm:left-7 z-20 max-w-[70vw]">
        {config.siteTitle.trim() && (
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#faf4ea] drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
            {config.siteTitle.trim()}
          </h1>
        )}
      </header>

      {/* Bottom-center "Go back to inside?" action shown once the cat is in the snow looking at the moon */}
      {isOutdoorPreset && showReturnInsideBtn && !letterOpen && !photosOpen && !devOpen && (
        <div className="fixed bottom-12 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={handleReturnInside}
            className="h-10 px-5 rounded-lg bg-[#18110e]/92 hover:bg-[#2a1f19] border border-[#f5e7d2]/24 text-sm font-medium text-[#faf4ea] shadow-xl transition-colors whitespace-nowrap"
          >
            Go back to inside?
          </button>
        </div>
      )}

      {/* Bottom edge kept completely clear of controls: ONLY quiet prompt or tiny no-backdrop caption */}
      {!activeCaptionText.trim() && stagePrompt && !letterOpen && !photosOpen && !devOpen && (
        <div className="pointer-events-none fixed bottom-5 left-1/2 -translate-x-1/2 z-20 text-center px-4 w-[min(88vw,560px)]">
          <p
            className="text-xs text-[#efe2ce]/92 font-normal"
            style={{ textShadow: '0 2px 10px rgba(0,0,0,0.92)' }}
          >
            {stagePrompt}
          </p>
        </div>
      )}

      {(inspectedTarget === 'fireplace' ||
        inspectedTarget === 'painting' ||
        inspectedTarget === 'cat_sleep' ||
        isRevealed) &&
        activeCaptionText.trim() &&
        !isOutdoorPreset &&
        !letterOpen &&
        !photosOpen &&
        !devOpen && (
          <div className="pointer-events-none fixed bottom-6 left-1/2 -translate-x-1/2 z-20 w-[min(88vw,560px)] text-center px-4">
            <p
              className="text-[11px] sm:text-[12px] leading-relaxed text-[#f7efe2]/94 font-normal text-balance"
              style={{
                textShadow: '0 1px 10px rgba(0,0,0,0.95), 0 0 22px rgba(0,0,0,0.8)',
              }}
            >
              {activeCaptionText}
            </p>
          </div>
        )}

      {/* === RIGHT-SIDE ONLY COLLAPSIBLE VERTICAL CONTROL RAIL (fully hidden until arrow tab is pulled) === */}
      <aside
        aria-label="Room and gift controls"
        className="fixed right-0 top-1/2 z-30 flex items-center transition-transform duration-300 ease-out"
        style={{
          transform: railCollapsed
            ? 'translate(calc(100% - 28px), -50%)'
            : 'translate(-12px, -50%)',
          maxHeight: '90vh',
        }}
      >
        {opticsOpen && !railCollapsed && (
          <div className="absolute right-full mr-2.5 top-1/2 -translate-y-1/2 w-[260px] rounded-xl bg-[#18110e]/96 border border-[#f5e7d2]/18 shadow-2xl p-3.5 text-[#efe2ce]">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-medium tracking-wide uppercase text-[#d9c9b4]">
                Render Quality
              </span>
              <span className="text-[11px] text-[#d4a24e] font-mono">
                {QUALITY_PRESETS[quality].label}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 mb-3">
              {(['low', 'medium', 'high'] as RenderQuality[]).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setQuality(tier)}
                  className={`h-8 rounded-lg text-xs font-medium transition-colors ${
                    quality === tier
                      ? 'bg-[#36271f] text-[#f2cf83] border border-[#d4a24e]/50'
                      : 'bg-[#241a15] text-[#d9c9b4] hover:bg-[#32241d]'
                  }`}
                >
                  {QUALITY_PRESETS[tier].label}
                </button>
              ))}
            </div>
            <label className="block mb-2.5">
              <div className="flex items-center justify-between text-[11px] text-[#d9c9b4] mb-1">
                <span>Exposure</span>
                <span className="font-mono text-[#efe2ce]">{exposure.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.85}
                max={1.3}
                step={0.01}
                value={exposure}
                onChange={(e) => setExposure(Number(e.target.value))}
                className="w-full accent-[#d4a24e]"
              />
            </label>
            <div className="flex items-center justify-between pt-2 border-t border-[#f5e7d2]/10">
              <span className="text-[11px] text-[#d9c9b4]">
                Lens DoF {quality !== 'high' ? '(High)' : ''}
              </span>
              <button
                type="button"
                disabled={quality !== 'high'}
                onClick={() => setDofEnabled((v) => !v)}
                className={`h-7 px-3 rounded-md text-[11px] font-medium transition-colors disabled:opacity-40 ${
                  dofEnabled && quality === 'high'
                    ? 'bg-[#213d30] text-[#dcebe1]'
                    : 'bg-[#241a15] text-[#d9c9b4] hover:bg-[#32241d]'
                }`}
              >
                {dofEnabled && quality === 'high' ? 'On' : 'Off'}
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setRailCollapsed((c) => !c);
            setOpticsOpen(false);
          }}
          aria-label={railCollapsed ? 'Show controls' : 'Hide controls'}
          className="h-14 w-7 flex items-center justify-center rounded-l-lg bg-[#1c1410]/94 border border-r-0 border-[#f5e7d2]/16 text-[#d9c9b4] hover:text-[#faf4ea] transition-colors shrink-0"
        >
          {railCollapsed ? (
            <ChevronLeft className="w-4 h-4" />
          ) : (
            <ChevronRight className="w-4 h-4" />
          )}
        </button>

        <nav
          aria-hidden={railCollapsed}
          className={`flex flex-col gap-1.5 p-2 rounded-xl bg-[#18110e]/94 border border-[#f5e7d2]/16 overflow-y-auto max-h-[86vh] w-[112px] ${
            railCollapsed ? 'pointer-events-none opacity-0' : 'shadow-2xl opacity-100'
          } transition-opacity duration-200`}
        >
          <button
            type="button"
            onClick={handlePrimaryGiftButton}
            className="h-9 px-2.5 flex items-center justify-center gap-1.5 rounded-lg bg-[#8f242c] hover:bg-[#a62c35] text-[#faf4ea] text-xs font-medium transition-colors whitespace-nowrap"
          >
            <Gift className="w-3.5 h-3.5 shrink-0" />
            <span>{primaryBtnLabel}</span>
          </button>

          {isRevealed && (
            <div className="flex flex-col gap-1 pt-1 border-t border-[#f5e7d2]/10">
              <button
                type="button"
                onClick={handleInspectBox}
                className={`h-8 px-2.5 flex items-center justify-start gap-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                  inspectedTarget === 'box'
                    ? 'bg-[#36271f] text-[#f2cf83] border border-[#d4a24e]/50'
                    : 'bg-[#241a15] text-[#ebe0ce] hover:bg-[#32241d]'
                }`}
              >
                <Gift className="w-3.5 h-3.5 text-[#d4a24e] shrink-0" />
                <span>Box Info</span>
              </button>

              <button
                type="button"
                onClick={handleInspectGift}
                className={`h-8 px-2.5 flex items-center justify-start gap-1.5 rounded-lg text-[11px] font-medium transition-colors truncate ${
                  inspectedTarget === 'gift'
                    ? 'bg-[#36271f] text-[#f2cf83] border border-[#d4a24e]/50'
                    : 'bg-[#241a15] text-[#ebe0ce] hover:bg-[#32241d]'
                }`}
              >
                <span className="truncate">
                  {config.giftType === 'custom' ? config.customGiftLabel : activeGiftMeta.label}
                </span>
              </button>

              <button
                type="button"
                onClick={handleInspectLetter}
                className="h-8 px-2.5 flex items-center justify-start gap-1.5 rounded-lg bg-[#241a15] hover:bg-[#32241d] text-[#ebe0ce] text-[11px] font-medium transition-colors whitespace-nowrap"
              >
                <MailOpen className="w-3.5 h-3.5 text-[#d4a24e] shrink-0" />
                <span>Letter</span>
              </button>

              <button
                type="button"
                onClick={handleInspectPhotos}
                className="h-8 px-2.5 flex items-center justify-start gap-1.5 rounded-lg bg-[#241a15] hover:bg-[#32241d] text-[#ebe0ce] text-[11px] font-medium transition-colors whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5 text-[#d4a24e] shrink-0" />
                <span>Photos</span>
              </button>
            </div>
          )}

          <div className="flex flex-col gap-1 pt-1 border-t border-[#f5e7d2]/10">
            <button
              type="button"
              onClick={handleClickFireplace}
              className={`h-8 px-2.5 flex items-center justify-start gap-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                cameraPreset === 'fireplace'
                  ? 'bg-[#3d2517] text-[#ffd4a0]'
                  : 'bg-[#241a15] text-[#ebe0ce] hover:bg-[#32241d]'
              }`}
            >
              <Flame className="w-3.5 h-3.5 shrink-0" />
              <span>Hearth</span>
            </button>

            <button
              type="button"
              onClick={() => handleGoView('tree')}
              className={`h-8 px-2.5 flex items-center justify-start gap-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                cameraPreset === 'tree'
                  ? 'bg-[#213d30] text-[#dcebe1]'
                  : 'bg-[#241a15] text-[#ebe0ce] hover:bg-[#32241d]'
              }`}
            >
              <Trees className="w-3.5 h-3.5 shrink-0" />
              <span>Tree</span>
            </button>

            <button
              type="button"
              onClick={() => handleGoView('window')}
              className={`h-8 px-2.5 flex items-center justify-start gap-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                cameraPreset === 'window'
                  ? 'bg-[#1c2f44] text-[#d4e8ff]'
                  : 'bg-[#241a15] text-[#ebe0ce] hover:bg-[#32241d]'
              }`}
            >
              <DoorOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Window</span>
            </button>

            <button
              type="button"
              onClick={() =>
                handlePetCat(
                  isOutdoorPreset
                    ? patioWalkToSnow
                      ? 'patio_snow'
                      : 'patio_follow'
                    : allExtracted && isRevealed
                    ? 'box_sleep'
                    : unwrapStage !== 'wrapped'
                    ? 'table_watch'
                    : 'floor_idle',
                )
              }
              className="h-8 px-2.5 flex items-center justify-start gap-1.5 rounded-lg bg-[#241a15] hover:bg-[#32241d] text-[#f5d0a9] text-[11px] font-medium transition-colors whitespace-nowrap"
            >
              <Cat className="w-3.5 h-3.5 shrink-0" />
              <span>Pet Cat</span>
            </button>
          </div>

          <div className="flex flex-col gap-1 pt-1 border-t border-[#f5e7d2]/10">
            <button
              type="button"
              onClick={() => {
                setDoorOpen(false);
                handleGoView(allExtracted && isRevealed ? 'table_wide' : isRevealed ? 'open' : 'hero');
              }}
              className="h-8 px-2.5 flex items-center justify-start gap-1.5 rounded-lg bg-[#241a15] hover:bg-[#32241d] text-[#ebe0ce] text-[11px] font-medium transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>Table</span>
            </button>

            <button
              type="button"
              onClick={() => setOpticsOpen((o) => !o)}
              className={`h-8 px-2.5 flex items-center justify-start gap-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                opticsOpen
                  ? 'bg-[#36271f] text-[#f2cf83] border border-[#d4a24e]/50'
                  : 'bg-[#241a15] text-[#ebe0ce] hover:bg-[#32241d]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span>{QUALITY_PRESETS[quality].label}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleAudio}
              className="h-8 px-2.5 flex items-center justify-start gap-1.5 rounded-lg bg-[#241a15] hover:bg-[#32241d] text-[#ebe0ce] text-[11px] font-medium transition-colors whitespace-nowrap"
            >
              {audioMuted || !audioStarted ? (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-[#a8957e] shrink-0" />
                  <span>Muted</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-[#d4a24e] shrink-0" />
                  <span>Music</span>
                </>
              )}
            </button>
          </div>
        </nav>
      </aside>

      {/* Unfolding Letter Parchment Reader */}
      <LetterOverlay
        open={letterOpen}
        title={config.letterTitle}
        body={config.letterBody}
        recipient={config.recipientLabel}
        sender={config.senderLabel}
        onClose={() => setLetterOpen(false)}
      />

      {/* Polaroid Photo Strip Inspect / Zoom Lightbox */}
      <PhotoViewerOverlay
        open={photosOpen}
        photos={config.photos}
        onClose={() => setPhotosOpen(false)}
      />

      {/* Hidden Developer Settings Modal (Ctrl + Alt + Shift + D) */}
      <DeveloperSettingsModal
        open={devOpen}
        config={config}
        token={adminToken}
        onTokenChange={setAdminToken}
        onDraftChange={(next) => setConfig(next)}
        onSaved={(saved) => setConfig(saved)}
        onClose={() => setDevOpen(false)}
      />
    </div>
  );
}
