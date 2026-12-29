// Copy buttons. If the clipboard is blocked, the text is selected so it can be copied by hand.
const LABEL_MS = 2500;     // how long the button says what happened

export function startCopyButtons() {
  document.querySelectorAll<HTMLElement>('[data-copy]').forEach(b => {
    const text = document.getElementById(b.dataset.copy ?? ''), label = b.textContent;
    if (!text) return;
    b.hidden = false; b.setAttribute('aria-live', 'polite');
    let timer: ReturnType<typeof setTimeout> | undefined;
    b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(text.textContent); b.textContent = 'Copied. Paste it into your agent'; }
      catch { const fold = text.closest('details'); if (fold) fold.open = true; getSelection()?.selectAllChildren(text); b.textContent = 'Selected, now copy it'; }
      clearTimeout(timer); timer = setTimeout(() => { b.textContent = label; }, LABEL_MS);
    });
  });
}
