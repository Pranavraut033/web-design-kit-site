// The brass switch of the bench: an over-centre switch like the old ones. You push and it holds back, and past halfway it takes
// itself off you and snaps over. The arm stands between -1 (left) and 1 (right); times are in seconds unless named otherwise.
import { calm, need } from './shared.ts';

const SWING_DEG = 34, FLEX_DEG = 3;                // the throw to each side; how far the arm gives before it moves
const SNAP = 260, PULL = 420, DRAG = 9;            // spring to the nearer end; spring between finger and arm; friction
const PULL_PX = 44, TAP_PX = 5;                    // finger travel for half a throw; less than this is a tap
const PUSH_S = 0.15, PUSH_TO = 1.3;                // a tap or a key pushes the arm this long, to just past the other end
const STEP_S = 1 / 240;

/** onThrow is told each time the arm arrives at an end. Returns the function that throws the switch to -1 or 1. */
export function startLever(lever: HTMLElement, onThrow: (right: boolean) => void): (to: number) => void {
  const arm = need<SVGElement>('#arm', lever);
  let at = 1, speed = 0, finger = 1, held = false, push = 0, pushed = 0, running = false, last = 0, left = 0;
  let drag: { x: number; from: number; far: number } | null = null;

  const draw = () => {
    const flex = held || push ? Math.max(-FLEX_DEG, Math.min(FLEX_DEG, (finger - at) * 4)) : 0;
    arm.setAttribute('transform', `rotate(${at * SWING_DEG + flex})`);
  };
  // One step of the movement. False once the arm lies still.
  function step(): boolean {
    if (push) {
      pushed += STEP_S; finger = push * (-1 + (1 + PUSH_TO) * Math.min(1, pushed / PUSH_S));
      if (at * push > 0.2) push = 0;                 // past halfway it goes by itself
    }
    speed += (SNAP * at + (held || push ? PULL * (finger - at) : 0) - DRAG * speed) * STEP_S;
    const inside = Math.abs(at) < 1;
    at += speed * STEP_S;
    if (Math.abs(at) >= 1) {
      at = Math.sign(at); speed = Math.abs(speed) > 6 ? -speed * 0.12 : 0;   // a dead stop with one small knock
      if (inside) onThrow(at > 0);
    }
    return held || push !== 0 || speed !== 0 || Math.abs(at) < 1;
  }
  function tick(now: number) {
    left += Math.min(0.05, (now - last) / 1000); last = now;
    for (running = true; left >= STEP_S; left -= STEP_S) running = step();
    draw();
    if (running) requestAnimationFrame(tick);
  }
  const go = () => { if (!running) { running = true; last = performance.now(); left = 0; requestAnimationFrame(tick); } };
  function flip(to: number) {
    drag = null; held = false;                       // the page may throw it out of a hand
    if (to === Math.sign(at) && !push) return;
    if (calm.matches) { at = to; speed = 0; draw(); onThrow(to > 0); return; }
    push = to; pushed = 0; go();
  }

  lever.addEventListener('pointerdown', e => {
    if (e.button) return;
    drag = { x: e.clientX, from: at, far: 0 }; lever.setPointerCapture(e.pointerId);
    finger = at; held = !calm.matches; push = 0;
    if (held) go();
  });
  lever.addEventListener('pointermove', e => {
    if (!drag) return;
    const d = e.clientX - drag.x;
    drag.far = Math.max(drag.far, Math.abs(d)); finger = drag.from + d / PULL_PX;
  });
  const letGo = (e: PointerEvent) => {
    if (!drag) return;
    const tap = drag.far < TAP_PX, d = e.clientX - drag.x;
    drag = null; held = false;
    if (e.type === 'pointerup' && tap) flip(-Math.sign(at)); else if (calm.matches && Math.abs(d) >= PULL_PX) flip(Math.sign(d));
  };
  lever.addEventListener('pointerup', letGo); lever.addEventListener('pointercancel', letGo);
  lever.addEventListener('click', e => { if (!e.detail) flip(-Math.sign(at)); });                 // Enter, Space, a screen reader
  lever.addEventListener('keydown', e => {
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
    const to = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (to) { e.preventDefault(); flip(to); }
  });
  draw();                                            // the page already draws it on the right, at SWING_DEG
  return flip;
}
