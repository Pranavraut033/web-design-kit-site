// Eggs take the focus away for a moment. This remembers where it was, inside a demo too, and gives it back.
import { q } from '../gallery.ts';

/** Returns a function that gives the focus back to what has it now. */
export function keepFocus(): () => void {
  const outer = document.activeElement as HTMLElement | null, doc = outer instanceof HTMLIFrameElement ? outer.contentDocument : null;
  const inner = doc?.activeElement as HTMLElement | null | undefined;   // no instanceof: it belongs to the demo's own window
  return () => {
    if (outer === q && matchMedia('(pointer: coarse)').matches) return;   // it would open the phone's keyboard
    (inner && inner !== doc?.body ? inner : outer)?.focus({ preventScroll: true });
  };
}

let back = () => {};
export function remember() {
  if (!document.activeElement?.closest('#note, .stray, .bin')) back = keepFocus();
}

export const focused = () => document.activeElement as HTMLElement | null;
/** Called with what had the focus before something was put away: if that is gone now, the focus goes back to where it was. */
export function giveBack(had: HTMLElement | null) {
  if (had?.hidden || had?.inert) back();
}
