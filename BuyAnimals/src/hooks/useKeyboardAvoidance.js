import { useEffect, useState } from 'react';

/**
 * Tracks mobile software keyboard opening via VisualViewport (only when unzoomed
 * on mobile viewports) so modals fit above the keyboard without disturbing zoom.
 */
export function useKeyboardAvoidance() {
  const [state, setState] = useState({
    keyboardHeight: 0,
    isKeyboardOpen: false,
    viewportHeight: null,
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) {
      return undefined;
    }

    const vv = window.visualViewport;
    let baselineHeight = Math.max(window.innerHeight, vv.height);

    const update = () => {
      const isMobileViewport = window.innerWidth < 768;
      const isZoomed = (vv.scale || 1) > 1.03;

      if (!isMobileViewport || isZoomed) {
        if (!isZoomed && vv.height >= window.innerHeight - 60) {
          baselineHeight = Math.max(window.innerHeight, vv.height);
        }
        setState((prev) =>
          prev.isKeyboardOpen || prev.keyboardHeight !== 0 || prev.viewportHeight !== null
            ? { keyboardHeight: 0, isKeyboardOpen: false, viewportHeight: null }
            : prev
        );
        return;
      }

      if (vv.height >= window.innerHeight - 60) {
        baselineHeight = Math.max(window.innerHeight, vv.height);
      }

      const rawDiff = Math.max(0, Math.round(baselineHeight - vv.height));
      const isOpen = rawDiff > 140;
      const nextHeight = isOpen ? Math.round(vv.height) : null;
      const nextKb = isOpen ? rawDiff : 0;

      setState((prev) =>
        prev.isKeyboardOpen === isOpen &&
        prev.keyboardHeight === nextKb &&
        prev.viewportHeight === nextHeight
          ? prev
          : {
              keyboardHeight: nextKb,
              isKeyboardOpen: isOpen,
              viewportHeight: nextHeight,
            }
      );
    };

    update();
    vv.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);

    return () => {
      vv.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  const modalOverlayStyle =
    state.isKeyboardOpen && state.viewportHeight
      ? {
          height: `${state.viewportHeight}px`,
          top: 0,
          bottom: 'auto',
        }
      : undefined;

  return {
    ...state,
    modalOverlayStyle,
  };
}
