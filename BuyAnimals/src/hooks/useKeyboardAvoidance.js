import { useEffect, useState } from 'react';

/**
 * Tracks mobile software keyboard opening using VisualViewport so modals,
 * sheets, and forms avoid getting covered on iOS Safari and Android Chrome.
 */
export function useKeyboardAvoidance() {
  const [state, setState] = useState({
    keyboardHeight: 0,
    isKeyboardOpen: false,
    viewportHeight: null,
    viewportOffsetTop: 0,
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) {
      return undefined;
    }

    const vv = window.visualViewport;
    let baselineHeight = Math.max(window.innerHeight, vv.height);

    const update = () => {
      // Refresh baseline when keyboard is clearly closed / orientation changes
      if (vv.height >= window.innerHeight - 60) {
        baselineHeight = Math.max(window.innerHeight, vv.height);
      }

      const rawDiff = Math.max(0, Math.round(baselineHeight - vv.height));
      const isOpen = rawDiff > 110;

      setState({
        keyboardHeight: isOpen ? rawDiff : 0,
        isKeyboardOpen: isOpen,
        viewportHeight: isOpen ? Math.round(vv.height) : null,
        viewportOffsetTop: isOpen ? Math.round(vv.offsetTop) : 0,
      });
    };

    const handleFocusIn = (event) => {
      const target = event?.target;
      if (
        !target ||
        (target.tagName !== 'INPUT' &&
          target.tagName !== 'TEXTAREA' &&
          target.tagName !== 'SELECT')
      ) {
        return;
      }

      if (window.innerWidth < 768) {
        setTimeout(() => {
          update();
          try {
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          } catch {
            // Ignore non-scrollable elements
          }
        }, 300);
      }
    };

    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    window.addEventListener('orientationchange', update);
    document.addEventListener('focusin', handleFocusIn);

    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      window.removeEventListener('orientationchange', update);
      document.removeEventListener('focusin', handleFocusIn);
    };
  }, []);

  const modalOverlayStyle =
    state.isKeyboardOpen && state.viewportHeight
      ? {
          top: `${state.viewportOffsetTop}px`,
          height: `${state.viewportHeight}px`,
          bottom: 'auto',
        }
      : undefined;

  return {
    ...state,
    modalOverlayStyle,
  };
}
