// The search box in the top bar of the gallery: typing, its keys, and Cmd+K or Ctrl+K from anywhere.
import { bringSheet, frames, gallery, need } from './shared.ts';
import { show } from './gallery.ts';

export function startSearchBox(q: HTMLInputElement) {
  q.addEventListener('input', () => {
    show(q.value.trim() ? 'all' : undefined);           // a search looks through every group
    if (/[\p{L}\p{N}]/u.test(q.value)) gallery?.scrollIntoView({ behavior: 'instant' });   // bring the matches into view, from anywhere on the page
  });
  const clear = () => { q.value = ''; show(); q.focus({ preventScroll: true }); };
  need('#q-clear').addEventListener('click', clear);
  q.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229) return;     // Enter here confirms a word in an input method
    if (e.key === 'Escape' && q.value) { e.preventDefault(); clear(); }
    if (e.key === 'Enter' && q.value.trim()) {
      const first = document.querySelector<HTMLElement>('#gallery section:not([hidden]) .sheet:not([hidden]) .open'), sheet = first?.closest<HTMLElement>('.sheet');
      if (first && sheet) { first.focus({ preventScroll: true }); bringSheet(sheet); }
    }
  });

  // Cmd+K on Apple devices, Ctrl+K elsewhere, jumps to the search. The key hint is shown only where it is true.
  const { userAgentData, platform }: Navigator & { userAgentData?: { platform?: string } } = navigator;   // TypeScript does not know the newer one
  const apple = /mac|iphone|ipad/i.test(userAgentData?.platform || platform);
  const keyHint = need('#q-key');
  keyHint.innerHTML = apple ? '<span>\u2318</span>K' : '<span>Ctrl</span>K';
  keyHint.hidden = false;
  q.setAttribute('aria-keyshortcuts', apple ? 'Meta+K' : 'Control+K');
  need('#q-keys').prepend((apple ? 'Command K' : 'Control K') + ' comes here. ');
  const toSearch = (e: KeyboardEvent) => {
    const isK = e.key.toLowerCase() === 'k' || (e.code === 'KeyK' && !/^[a-z]$/i.test(e.key));   // the K key on a non-Latin layout too
    if (!isK || e.defaultPrevented || (apple ? !e.metaKey || e.ctrlKey : !e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
    e.preventDefault(); window.focus(); q.focus({ preventScroll: true }); q.select();
  };
  addEventListener('keydown', toSearch);
  // Keys pressed inside a demo stay in its frame, so each frame listens too. A demo that uses the shortcut itself keeps it.
  frames.forEach(f => f.addEventListener('load', () => f.contentWindow?.addEventListener('keydown', toSearch)));
  addEventListener('pageshow', () => show());           // a reload or Back can restore the typed search
}
