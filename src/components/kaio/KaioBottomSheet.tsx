import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from 'motion/react';
import { X } from 'lucide-react';
import { KAIO_INSTANT_TRANSITION, KAIO_SPRINGS } from './springs';

export interface KaioBottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  titleId?: string;
  children: React.ReactNode;
  className?: string;
}

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  'a[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * Spring-driven modal bottom sheet (`KAIO_SPRINGS.fluid`) with swipe-down-to-dismiss,
 * cool `#F1F5FA` canvas (`glass.md`), accessible close button (rule T4), focus trap,
 * Escape handling, and body scroll lock.
 */
export const KaioBottomSheet: React.FC<KaioBottomSheetProps> = ({
  open,
  onClose,
  title,
  titleId,
  children,
  className = '',
}) => {
  const reducedMotion = useReducedMotion();
  const autoTitleId = useId();
  const resolvedTitleId = titleId ?? `kaio-sheet-title-${autoTitleId}`;
  const sheetRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.requestAnimationFrame(() => {
      sheetRef.current?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key === 'Tab' && sheetRef.current) {
        const focusable = sheetRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;
        if (event.shiftKey && (active === first || active === sheetRef.current)) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open]);

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 90 || info.velocity.y > 420) {
      onClose();
    }
  };

  const sheetTree = (
    <AnimatePresence>
      {open && (
        <div className="cv-kaio-sheet-root fixed inset-0 z-[60] flex items-end justify-center">
          <motion.div
            aria-hidden="true"
            className="cv-kaio-sheet-scrim absolute inset-0"
            style={{ backgroundColor: 'rgba(11, 27, 43, 0.42)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={reducedMotion ? KAIO_INSTANT_TRANSITION : { duration: 0.2 }}
            onClick={onClose}
          />
          <motion.div
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={resolvedTitleId}
            tabIndex={-1}
            className={`cv-kaio-sheet relative z-10 w-full max-w-[640px] max-h-[88dvh] flex flex-col rounded-t-[28px] outline-none ${className}`.trim()}
            style={{
              backgroundColor: '#F1F5FA',
              color: 'var(--md-sys-color-on-surface, #1f1b13)',
              boxShadow:
                'inset 0 1px 0 rgba(255, 255, 255, 0.92), 0 -10px 36px rgba(11, 60, 93, 0.16)',
              paddingBottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
            }}
            initial={reducedMotion ? { opacity: 0 } : { y: '100%' }}
            animate={reducedMotion ? { opacity: 1 } : { y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { y: '100%' }}
            transition={reducedMotion ? KAIO_INSTANT_TRANSITION : KAIO_SPRINGS.fluid}
            drag={reducedMotion ? false : 'y'}
            dragConstraints={{ top: 0 }}
            dragElastic={{ top: 0.06, bottom: 0.35 }}
            onDragEnd={handleDragEnd}
          >
            <div className="px-4 pt-3 pb-2 shrink-0">
              <span
                aria-hidden="true"
                className="mx-auto mb-2.5 block h-1 w-9 rounded-full bg-[#0b3c5d]/25"
              />
              <div className="flex items-center justify-between gap-3">
                <h2
                  id={resolvedTitleId}
                  className="cv-font-display text-lg font-bold leading-snug text-[#0b3c5d] px-1"
                >
                  {title}
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Đóng"
                  className="inline-grid place-items-center w-11 h-11 rounded-full bg-white/85 text-[#0b3c5d] border border-[#0b3c5d]/15 shadow-xs active:scale-95 transition-transform"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
            </div>
            <div
              className="overflow-y-auto overscroll-contain px-2 flex-1 min-h-0"
              onPointerDownCapture={(e) => {
                if (e.currentTarget.scrollTop > 0) {
                  e.stopPropagation();
                }
              }}
            >
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document !== 'undefined') {
    return createPortal(sheetTree, document.body);
  }
  return sheetTree;
};
