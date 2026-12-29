// The visitor's hand on the lamps of the home page: they answer the mouse and a press.
import { wake } from './clock.ts';
import { size } from './page.ts';
import { pointer, poke } from './physics.ts';

export function watchHand() {
  addEventListener('pointermove', e => {
    pointer.toX = e.clientX / size.width * 2 - 1;
    pointer.toY = 1 - e.clientY / size.height * 2;
    pointer.inside = true;
    wake();
  }, { passive: true });
  addEventListener('pointerdown', e => poke(e.clientX, e.clientY), { passive: true, capture: true });
}
