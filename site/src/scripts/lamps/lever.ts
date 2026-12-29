// The lever between the kit and the generic look, as the stage sees it (scripts/bench.ts throws it).
import { wake } from './clock.ts';
import { home, root, seen, stage } from './page.ts';

export const lever = {
  /** When it was last thrown, on the stage's clock. */
  turned: 0,
};
/** The lever stands at the generic look: only the work light burns. */
export const unlit = () => !!home?.bench.classList.contains('plain');

/** `thrown` runs each time the lever has gone over. */
export function watchLever(thrown: () => void) {
  if (!home) return;
  const { bench } = home;
  new MutationObserver(() => {
    root.classList.toggle('unlit', unlit());
    lever.turned = stage.clock - Number(seen.scroll > 0);   // once somebody scrolls, all lamps come back together, not one after the other
    wake();
    thrown();
  }).observe(bench, { attributeFilter: ['class'] });
}
