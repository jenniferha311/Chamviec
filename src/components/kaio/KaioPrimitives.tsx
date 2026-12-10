import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { getKaioGlassEnabled, subscribeKaioGlass } from '../../utils/capacitorBridge';
import { kaioHaptics } from '../../utils/kaioHaptics';
import { KAIO_INSTANT_TRANSITION, KAIO_SPRINGS } from './springs';

/* -------------------------------------------------------------------------- */
/* KaioAmbientBackdrop                                                        */
/* -------------------------------------------------------------------------- */

function prefersHighContrast(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-contrast: more)').matches;
  } catch {
    return false;
  }
}

/**
 * Luminous pearl-sky -> mint-cream -> warm-peach daylight canvas with subtle
 * CHẠM VIỆC teal and warm-amber radial blooms behind Liquid Glass surfaces.
 */
export const KaioAmbientBackdrop: React.FC = () => {
  const [glassEnabled, setGlassEnabled] = useState<boolean>(() => getKaioGlassEnabled());
  const [highContrast, setHighContrast] = useState<boolean>(() => prefersHighContrast());

  useEffect(() => {
    const unsubscribe = subscribeKaioGlass(setGlassEnabled);
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return unsubscribe;
    }
    const mq = window.matchMedia('(prefers-contrast: more)');
    const onChange = () => setHighContrast(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => {
      unsubscribe();
      mq.removeEventListener?.('change', onChange);
    };
  }, []);

  if (!glassEnabled || highContrast) {
    return null;
  }

  return (
    <div
      className="cv-ambient-backdrop"
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: -1,
        pointerEvents: 'none',
        background: [
          'radial-gradient(64% 46% at 12% 8%, rgba(15, 118, 110, 0.11) 0%, rgba(15, 118, 110, 0) 72%)',
          'radial-gradient(58% 44% at 88% 18%, rgba(180, 83, 9, 0.09) 0%, rgba(180, 83, 9, 0) 70%)',
          'radial-gradient(52% 40% at 50% 92%, rgba(11, 60, 93, 0.07) 0%, rgba(11, 60, 93, 0) 72%)',
          'linear-gradient(155deg, #E1F1EE 0%, #F4F7F8 52%, #FBF0E4 100%)',
        ].join(', '),
      }}
    />
  );
};

/* -------------------------------------------------------------------------- */
/* KaioPressScale                                                             */
/* -------------------------------------------------------------------------- */

export interface KaioPressScaleProps {
  children: React.ReactNode;
  enabled?: boolean;
  haptic?: 'selection' | 'action' | 'none';
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Tactile 60fps spring press scale (`0.96`) with optional native haptic feedback.
 */
export const KaioPressScale: React.FC<KaioPressScaleProps> = ({
  children,
  enabled = true,
  haptic = 'none',
  className,
  style,
}) => {
  const reducedMotion = useReducedMotion();

  if (!enabled || reducedMotion) {
    if (className || style) {
      return (
        <div className={className} style={style}>
          {children}
        </div>
      );
    }
    return <>{children}</>;
  }

  const handleTap = () => {
    if (haptic === 'selection') kaioHaptics.selection();
    else if (haptic === 'action') kaioHaptics.action();
  };

  return (
    <motion.div
      className={className}
      style={style}
      whileTap={{ scale: 0.96 }}
      transition={KAIO_SPRINGS.tactile}
      onTap={haptic !== 'none' ? handleTap : undefined}
    >
      {children}
    </motion.div>
  );
};

/* -------------------------------------------------------------------------- */
/* KaioRollingCounter                                                         */
/* -------------------------------------------------------------------------- */

export interface KaioRollingCounterProps {
  value: number;
  suffix?: string;
  className?: string;
}

/**
 * Smooth requestAnimationFrame cubic-out rolling number with tabular numerals.
 */
export const KaioRollingCounter: React.FC<KaioRollingCounterProps> = ({
  value,
  suffix = '',
  className,
}) => {
  const reducedMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState<number>(() => (reducedMotion ? value : 0));
  const currentRef = useRef<number>(reducedMotion ? value : 0);

  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      currentRef.current = value;
      setDisplayValue(value);
      return;
    }

    const from = currentRef.current;
    if (from === value) {
      setDisplayValue(value);
      return;
    }

    const durationMs = 560;
    const start = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, Math.max(0, elapsed / durationMs));
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(from + (value - from) * eased);
      currentRef.current = next;
      setDisplayValue(next);

      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
      } else {
        currentRef.current = value;
        setDisplayValue(value);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => {
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, [value, reducedMotion]);

  const formatted = Number.isFinite(displayValue)
    ? Math.round(displayValue).toLocaleString('vi-VN')
    : '0';

  return (
    <span className={className} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {formatted}
      {suffix}
    </span>
  );
};

/* -------------------------------------------------------------------------- */
/* KaioStaggeredGroup & KaioStaggeredItem                                     */
/* -------------------------------------------------------------------------- */

interface StaggerContextValue {
  staggerDelay: number;
  maxDelay: number;
  claimIndex: () => number;
}

const StaggerContext = createContext<StaggerContextValue>({
  staggerDelay: 0.045,
  maxDelay: 0.32,
  claimIndex: () => 0,
});

export interface KaioStaggeredGroupProps {
  children: React.ReactNode;
  className?: string;
  staggerDelay?: number;
  maxDelay?: number;
}

/**
 * Coordinates progressive staggered reveal (`0.045s` step, capped <= `0.32s` total).
 */
export const KaioStaggeredGroup: React.FC<KaioStaggeredGroupProps> = ({
  children,
  className,
  staggerDelay = 0.045,
  maxDelay = 0.32,
}) => {
  const counterRef = useRef(0);
  counterRef.current = 0;

  const ctx = useMemo<StaggerContextValue>(
    () => ({
      staggerDelay,
      maxDelay,
      claimIndex: () => counterRef.current++,
    }),
    [staggerDelay, maxDelay],
  );

  return (
    <StaggerContext.Provider value={ctx}>
      <div className={className}>{children}</div>
    </StaggerContext.Provider>
  );
};

export interface KaioStaggeredItemProps {
  children: React.ReactNode;
  className?: string;
  index?: number;
}

/**
 * Staggered reveal item (`y: 12 -> 0`, `opacity: 0 -> 1`) that clears its transform
 * wrapper once settled so `position: fixed` descendants are never trapped.
 */
export const KaioStaggeredItem: React.FC<KaioStaggeredItemProps> = ({
  children,
  className,
  index,
}) => {
  const reducedMotion = useReducedMotion();
  const ctx = useContext(StaggerContext);
  const autoIndexRef = useRef<number | null>(null);
  if (autoIndexRef.current === null) {
    autoIndexRef.current = index ?? ctx.claimIndex();
  }
  const resolvedIndex = index ?? autoIndexRef.current;
  const [settled, setSettled] = useState<boolean>(Boolean(reducedMotion));

  if (reducedMotion || settled) {
    return <div className={className}>{children}</div>;
  }

  const delay = Math.min(Math.max(0, resolvedIndex) * ctx.staggerDelay, ctx.maxDelay);

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...KAIO_SPRINGS.fluid, delay }}
      onAnimationComplete={() => setSettled(true)}
    >
      {children}
    </motion.div>
  );
};

/* -------------------------------------------------------------------------- */
/* KaioGlassTabs                                                              */
/* -------------------------------------------------------------------------- */

export interface KaioGlassTabItem {
  id: string;
  label: string;
  badge?: string | number;
}

export interface KaioGlassTabsProps {
  tabs: KaioGlassTabItem[];
  activeId: string;
  onChange: (id: string) => void;
  layoutId?: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * Segmented Apple Liquid Glass capsule with a travelling liquid pill and
 * natural Vietnamese tab widths (scrolls horizontally instead of truncating).
 */
export const KaioGlassTabs: React.FC<KaioGlassTabsProps> = ({
  tabs,
  activeId,
  onChange,
  layoutId,
  ariaLabel,
  className = '',
}) => {
  const reducedMotion = useReducedMotion();
  const autoGroupId = useId();
  const resolvedLayoutId = layoutId ?? `kaio-glass-tabs-${autoGroupId}`;
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const activeEl = tabRefs.current[activeId];
    activeEl?.scrollIntoView?.({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'nearest',
      inline: 'center',
    });
  }, [activeId, reducedMotion]);

  const selectTab = (id: string) => {
    if (id === activeId) return;
    kaioHaptics.selection();
    onChange(id);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!tabs.length) return;
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;

    if (nextIndex >= 0) {
      event.preventDefault();
      const target = tabs[nextIndex];
      selectTab(target.id);
      tabRefs.current[target.id]?.focus();
    }
  };

  return (
    <LayoutGroup id={autoGroupId}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={`cv-glass-tabs ${className}`.trim()}
      >
        {tabs.map((tab, index) => {
          const isActive = tab.id === activeId;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              data-active={isActive ? 'true' : 'false'}
              className="cv-glass-tabs__tab"
              onClick={() => selectTab(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, index)}
            >
              {isActive && (
                <motion.span
                  layoutId={resolvedLayoutId}
                  className="cv-glass-tabs__pill"
                  aria-hidden="true"
                  transition={reducedMotion ? KAIO_INSTANT_TRANSITION : KAIO_SPRINGS.liquidPill}
                />
              )}
              <span className="cv-glass-tabs__label">{tab.label}</span>
              {tab.badge !== undefined && tab.badge !== '' && (
                <span className="cv-glass-tabs__badge">{tab.badge}</span>
              )}
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
};

/* -------------------------------------------------------------------------- */
/* KaioVoiceOrb                                                               */
/* -------------------------------------------------------------------------- */

export interface KaioVoiceOrbProps {
  children: React.ReactNode;
  active?: boolean;
  className?: string;
}

/**
 * Subtle breathing teal/amber Liquid Glass aura ring around Firefly LUMI.
 */
export const KaioVoiceOrb: React.FC<KaioVoiceOrbProps> = ({
  children,
  active = false,
  className = '',
}) => {
  const reducedMotion = useReducedMotion();

  return (
    <div className={`cv-voice-orb relative inline-flex items-center justify-center ${className}`.trim()}>
      {!reducedMotion && (
        <motion.span
          aria-hidden="true"
          className="cv-voice-orb__aura pointer-events-none absolute -inset-1.5 rounded-full"
          style={{
            background:
              'conic-gradient(from 0deg, rgba(15, 118, 110, 0.32), rgba(180, 83, 9, 0.28), rgba(15, 118, 110, 0.32))',
            filter: 'blur(4px)',
          }}
          animate={
            active
              ? { scale: [1, 1.12, 1], opacity: [0.65, 0.95, 0.65] }
              : { scale: [1, 1.06, 1], opacity: [0.35, 0.58, 0.35] }
          }
          transition={{
            duration: active ? 1.8 : 3.2,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      )}
      <div className="relative z-10 inline-flex items-center justify-center">{children}</div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* KaioToastProvider & useKaioToast                                           */
/* -------------------------------------------------------------------------- */

export interface KaioToastOptions {
  icon?: React.ReactNode;
  durationMs?: number;
}

export interface KaioToastContextValue {
  showToast: (message: string, opts?: KaioToastOptions) => void;
}

interface ToastItem {
  id: number;
  message: string;
  icon?: React.ReactNode;
}

const KaioToastContext = createContext<KaioToastContextValue>({
  showToast: () => {},
});

/**
 * Provides bouncy spring confirmation toasts with solid high-contrast `inverseSurface`
 * (`#231f17` / `#fff8f1`) per `glass.md` (never glass).
 */
export const KaioToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const reducedMotion = useReducedMotion();
  const [toast, setToast] = useState<ToastItem | null>(null);
  const timerRef = useRef<number | null>(null);
  const seqRef = useRef(0);

  const showToast = useCallback((message: string, opts?: KaioToastOptions) => {
    if (timerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(timerRef.current);
    }
    const id = ++seqRef.current;
    setToast({ id, message, icon: opts?.icon });
    if (typeof window !== 'undefined') {
      timerRef.current = window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, opts?.durationMs ?? 3200);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <KaioToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed inset-x-0 z-[70] flex justify-center px-4"
        style={{ bottom: 'calc(92px + var(--cv-safe-bottom, 0px))' }}
      >
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              role="status"
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.92 }}
              animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.95 }}
              transition={reducedMotion ? KAIO_INSTANT_TRANSITION : KAIO_SPRINGS.bouncy}
              className="pointer-events-auto inline-flex max-w-md items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold shadow-lg"
              style={{
                backgroundColor: '#231f17',
                color: '#fff8f1',
                boxShadow: '0 12px 28px rgba(11, 27, 43, 0.24)',
              }}
            >
              {toast.icon && <span className="shrink-0 text-[#8bceff]">{toast.icon}</span>}
              <span>{toast.message}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </KaioToastContext.Provider>
  );
};

export function useKaioToast(): KaioToastContextValue {
  return useContext(KaioToastContext);
}

/* -------------------------------------------------------------------------- */
/* KaioCheckmarkDraw & KaioCelebrationBurst                                   */
/* -------------------------------------------------------------------------- */

export interface KaioCheckmarkDrawProps {
  size?: number;
  color?: string;
  className?: string;
}

/**
 * Animated SVG checkmark path draw in CHẠM VIỆC teal (jumps on reduced motion).
 */
export const KaioCheckmarkDraw: React.FC<KaioCheckmarkDrawProps> = ({
  size = 44,
  color = '#0f766e',
  className = '',
}) => {
  const reducedMotion = useReducedMotion();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <motion.circle
        cx="22"
        cy="22"
        r="19"
        stroke={color}
        strokeWidth="2.5"
        fill="rgba(15, 118, 110, 0.1)"
        initial={reducedMotion ? { pathLength: 1 } : { pathLength: 0, opacity: 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={reducedMotion ? KAIO_INSTANT_TRANSITION : { duration: 0.4, ease: [0.05, 0.7, 0.1, 1] }}
      />
      <motion.path
        d="M14 22.5L19.5 28L30.5 16.5"
        stroke={color}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={
          reducedMotion
            ? KAIO_INSTANT_TRANSITION
            : { duration: 0.34, delay: 0.16, ease: [0.05, 0.7, 0.1, 1] }
        }
      />
    </svg>
  );
};

const CELEBRATION_COLORS = ['#0f766e', '#b45309', '#0f79ad', '#14b8a6', '#f59e0b', '#0b3c5d'];

const CELEBRATION_PARTICLES = Array.from({ length: 16 }, (_, idx) => {
  const angle = (idx / 16) * Math.PI * 2 + (idx % 2 === 0 ? 0.1 : -0.1);
  const distance = 44 + (idx % 4) * 18;
  return {
    id: idx,
    dx: Math.round(Math.cos(angle) * distance),
    dy: Math.round(Math.sin(angle) * distance),
    size: idx % 3 === 0 ? 8 : 6,
    rotate: (idx * 45) % 360,
    color: CELEBRATION_COLORS[idx % CELEBRATION_COLORS.length],
    isCapsule: idx % 2 === 0,
  };
});

export interface KaioCelebrationBurstProps {
  active?: boolean;
  className?: string;
  children?: React.ReactNode;
}

/**
 * 16-particle celebration burst in CHẠM VIỆC teal/amber/sky. Skips particles on reduced motion.
 */
export const KaioCelebrationBurst: React.FC<KaioCelebrationBurstProps> = ({
  active = true,
  className = '',
  children,
}) => {
  const reducedMotion = useReducedMotion();

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`.trim()}>
      {active && !reducedMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
        >
          {CELEBRATION_PARTICLES.map((p) => (
            <motion.span
              key={p.id}
              style={{
                position: 'absolute',
                width: p.isCapsule ? p.size * 1.6 : p.size,
                height: p.size,
                borderRadius: 9999,
                backgroundColor: p.color,
              }}
              initial={{ x: 0, y: 0, scale: 0.2, opacity: 1, rotate: 0 }}
              animate={{
                x: p.dx,
                y: p.dy,
                scale: [0.3, 1.15, 0.7],
                opacity: [1, 1, 0],
                rotate: p.rotate,
              }}
              transition={{
                duration: 0.85,
                ease: [0.05, 0.7, 0.1, 1],
              }}
            />
          ))}
        </div>
      )}
      {children}
    </div>
  );
};
