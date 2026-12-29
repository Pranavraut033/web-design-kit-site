// The two sample pages, let down on cables for Manbun to judge. A good one is pulled up again, a generic one is tipped off the word.
import { clamp, mix, type Vec3 } from '../lamps/maths.ts';
import { S, state } from './body.ts';
import { CABLE, INK, NIGHT } from './figure.ts';
import { stage, svg } from './layers.ts';
import { lastLetter, land, letters, tallest, type Letter } from './letters.ts';
import { glide, n1, RAD } from './sums.ts';

export type Kind = 'generic' | 'care';
export interface Sheet {
  kind: Kind;
  w: number; h: number;
  /** Its lower left corner, and how it hangs or turns (radians), each with its speed. */
  x: number; y: number; vy: number; r: number; vr: number; vx: number; dx: number;
  state: 'down' | 'up' | 'tip' | 'fall';
  /** It waits higher up until Manbun has made room. */
  wait: boolean; clear(x: number): boolean;
  /** Where it lands, on which letters, and round which edge it is tipped. */
  land: number; on: Letter[]; pivot: number; down: boolean;
  /** How far a foot pushes it. */
  push: number;
  /** 0 to 1: its cables have let go. */
  loose: number;
  g: SVGElement; dark: SVGElement; cable: SVGElement; turning: SVGElement;
}
export let sheets: Sheet[] = [];
let art: Record<Kind, Element>;
export const useArt = (pages: Record<Kind, Element>) => { art = pages; };

export function lower(kind: Kind): Sheet {
  const last = lastLetter(), i = letters.length - 2, u = letters[i], bad = kind === 'generic', { em } = land;
  const clear = land.above ? land.open - 48 : 0;   // a wide page does not touch the line above
  const x = bad ? last.x + last.l - 4 : Math.max(clear, letters[i - 1].x + letters[i - 1].l + em * (em < 200 ? 0.32 : 0.19));
  const w = bad ? em * 0.98 : last.x + last.l + em * 0.13 - x, h = w * 0.68;
  const g = svg('g', {}, stage), dark = svg('rect', { width: w, height: h, rx: 9, fill: NIGHT, opacity: 0.3 }, g);
  const cable = svg('path', { fill: 'none', stroke: CABLE, 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  stage.prepend(cable);
  const turning = svg('g', {}, g);
  const picture = svg('svg', { viewBox: art[kind].getAttribute('viewBox') ?? '', width: w, height: h, y: -h, preserveAspectRatio: 'none' }, turning);
  picture.innerHTML = art[kind].innerHTML;
  svg('rect', { y: -h, width: w, height: h, fill: 'none', stroke: INK, 'stroke-width': 2.5 }, turning);
  const sheet: Sheet = {
    kind, w, h, x, y: 900, vy: 0, r: 0, vr: 0, vx: 0, dx: 0, state: 'down', wait: true, clear: at => at < x - 52 || at > x + w + 14,
    land: tallest(bad ? last.x : u.x, bad ? last.x + last.wide : u.x + u.wide) + 1, on: bad ? [last] : [u, last], pivot: bad ? last.x + last.r - 3 : x + w,
    down: false, push: 0, loose: 0, g, dark, cable, turning,
  };
  sheets.push(sheet);
  return sheet;
}

/** A place on a sheet, from its lower left corner. One being tipped turns about the edge of the last letter. */
export function onSheet(p: Sheet, x: number, y: number): Vec3 {
  const s = Math.sin(p.r), c = Math.cos(p.r), dx = p.x + x - p.pivot;
  return [p.pivot + dx * c + y * s + p.dx, p.y + y * c - dx * s, 0];
}

function remove(p: Sheet) {
  p.g.remove();
  p.cable.remove();
}
export function clearSheets() {
  sheets.forEach(remove);
  sheets = [];
}

export function stepSheets(h: number) {
  sheets = sheets.filter(p => {
    if (p.state === 'down' || p.state === 'up') hang(p, h);
    else if (p.state === 'tip') {   // past its balance it goes by itself
      p.vr += (p.r > 0.2 ? 7.5 * Math.sin(p.r) : 60 * (p.push - p.r) - 14 * p.vr) * h;
      p.r += p.vr * h;
      if (p.r > 1.25) {
        Object.assign(p, { state: 'fall', vy: -60, vx: 120 });
        p.on.forEach(l => { l.gd = 0; });
      }
    } else {
      p.vy -= 1150 * h;
      p.y += p.vy * h;
      p.dx += p.vx * h;
      p.vr *= 1 - 0.4 * h;
      p.r += p.vr * h;
    }
    if (p.state === 'tip' || p.state === 'fall') p.loose = Math.min(1, p.loose + h * 1.1);
    if (p.y > -1500 && (p.state !== 'up' || p.y < 1000)) return true;
    p.on.forEach(l => { l.gd = 0; });
    remove(p);
    return false;
  });
}
function hang(p: Sheet, h: number) {
  const up = p.state === 'up';
  if (p.wait && p.clear(S.px.v) && !state.seated && !state.behind) p.wait = false;
  const goal = up ? 1100 : p.wait ? p.land + 460 : p.land, w = up ? 2.6 : 4.2;
  p.vy += (w * w * (goal - p.y) - 2 * w * p.vy) * h;
  p.y += p.vy * h;
  const down = p.y - p.land < 1.5 && !up;
  if (down !== p.down) {
    p.down = down;
    p.on.forEach(l => { l.gd = down ? 1.6 : 0; });
  }
  p.vr += (-30 * p.r - 2.4 * p.vr - (down ? 0 : p.vy * 0.0007)) * h;
  p.r += p.vr * h;
  if (down) p.r *= 0.96;
}

export function drawSheets(away: { x: number; y: number }) {
  for (const p of sheets) {
    const o = onSheet(p, 0, 0), turned = `rotate(${n1(p.r / RAD)})`;
    p.turning.setAttribute('transform', `translate(${n1(o[0])} ${n1(-o[1])}) ${turned}`);
    p.dark.setAttribute('transform', `translate(${n1(o[0] + away.x * 17)} ${n1(-o[1] + away.y * 17)}) ${turned} translate(0 ${n1(-p.h)})`);
    const shows = p.state === 'fall' ? 1.3 + p.y / 260 : (1000 - p.y) / 200;   // gone before it crosses the text below, or comes too high
    p.g.setAttribute('opacity', clamp(shows).toFixed(2));
    const up = p.land + p.h + glide(p.loose) * 1300;
    p.cable.setAttribute('d', [0.16, 0.84].map(part => {
      const end = p.loose ? [p.x + p.w * part, up] : onSheet(p, p.w * part, p.h);
      return `M${n1(end[0])} ${n1(-end[1])}L${n1(mix(end[0], p.x + p.w * part, 0.5))} -2400`;
    }).join(''));
  }
}
