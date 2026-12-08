import type { Driver } from 'driver.js';
import { trapTourFocus } from '$lib/tour-focus';

const TOUR_STEPS = [
  { element: '.selector-row', popover: { title: 'Your schedule', description: 'Set your typical wake-up and bedtime to see how daylight fits your day.', side: 'bottom' as const, align: 'start' as const } },
  { element: '.mode-toggle', popover: { title: 'Three scenarios', description: 'Compare Pacific Time (PCT), the old clock-change system, and permanent standard time.', side: 'bottom' as const, align: 'center' as const } },
  { element: '.canvas-container', popover: { title: 'Your daylight', description: 'The shaded band shows sunlight during your waking hours. Hover, tap, or use the date control below the chart for sunrise and sunset times.', side: 'bottom' as const, align: 'center' as const } },
  { element: '.context-toggle-grid', popover: { title: 'Your daily life', description: 'See how the time change affects sports, school mornings, evenings after work, and the stock market.', side: 'bottom' as const, align: 'center' as const } },
];

function rememberTourDismissal() {
  try { localStorage.setItem('vdt_tour_done', '1'); } catch { /* Storage may be blocked. */ }
}

function positionTarget(element?: Element) {
  if (element) window.scrollTo({ top: window.scrollY + element.getBoundingClientRect().top - 16, behavior: 'instant' });
}

export function createTourController() {
  let tour: Driver | undefined;
  let loading = false;
  let disposed = false;
  let releaseFocus: (() => void) | undefined;
  let releaseLayout: (() => void) | undefined;

  function releaseHandlers() {
    releaseFocus?.();
    releaseFocus = undefined;
    releaseLayout?.();
    releaseLayout = undefined;
  }

  async function start() {
    if (disposed || loading || tour?.isActive()) return;
    loading = true;
    const previousFocus = document.activeElement as HTMLElement | null;
    try {
      const [{ driver }] = await Promise.all([
        import('driver.js'),
        import('driver.js/dist/driver.css'),
        import('./tour.css'),
      ]);
      if (disposed) return;

      const finish = () => {
        releaseHandlers();
        rememberTourDismissal();
        queueMicrotask(() => { if (previousFocus?.isConnected) previousFocus.focus(); });
      };

      tour = driver({
        showProgress: true,
        animate: false,
        disableActiveInteraction: true,
        overlayOpacity: 0,
        stagePadding: 0,
        popoverClass: 'daylight-tour',
        nextBtnText: 'Next',
        prevBtnText: 'Back',
        doneBtnText: 'Done',
        onDestroyStarted: (_el, _step, { driver: activeTour }) => {
          finish();
          activeTour.destroy();
        },
        onDestroyed: finish,
        onHighlightStarted: (element) => positionTarget(element),
        onHighlighted: (element, _step, { driver: activeTour }) => {
          if (element) {
            positionTarget(element);
            activeTour.refresh();
          }
        },
        onPopoverRender: (popover, { driver: activeTour }) => {
          popover.closeButton.setAttribute('aria-label', 'Close tour');
          popover.previousButton.hidden = activeTour.isFirstStep();
          popover.previousButton.style.display = activeTour.isFirstStep() ? 'none' : 'block';
          const skip = document.createElement('button');
          skip.type = 'button';
          skip.className = 'tour-skip';
          skip.textContent = 'Skip tour';
          skip.addEventListener('click', () => { finish(); activeTour.destroy(); });
          popover.footer.prepend(skip);
          releaseFocus?.();
          releaseFocus = trapTourFocus(popover.wrapper);
        },
        steps: TOUR_STEPS,
      });

      const reposition = () => {
        if (!tour?.isActive()) return;
        positionTarget(tour.getActiveElement());
        tour.refresh();
      };
      window.addEventListener('resize', reposition);
      releaseLayout = () => window.removeEventListener('resize', reposition);
      tour.drive();
    } finally {
      loading = false;
    }
  }

  function destroy() {
    disposed = true;
    tour?.destroy();
    releaseHandlers();
  }

  return { start, destroy };
}
