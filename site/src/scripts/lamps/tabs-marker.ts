// The row of groups. The marker behind the chosen group is pulled across like a boat on a rope: the front goes first and the back follows.
import { calm } from '../shared.ts';

const marker = Object.assign(document.createElement('i'), { className: 'pill' });
const edges = { left: 0, right: 0, speedL: 0, speedR: 0 };
let goalL = 0, goalR = 0;

function readGoal() {
  const chosen = document.querySelector<HTMLElement>('.tabs [aria-pressed="true"]');
  goalL = chosen ? chosen.offsetLeft : 0;
  goalR = chosen ? chosen.offsetLeft + chosen.offsetWidth : 0;
}

function draw() {
  const { left, right } = edges;
  marker.style.transform = `translateX(${left.toFixed(2)}px)`;
  marker.style.width = (right - left).toFixed(2) + 'px';
}

function jump() {
  Object.assign(edges, { left: goalL, right: goalR, speedL: 0, speedR: 0 });
  draw();
}

export function addMarker() {
  marker.setAttribute('aria-hidden', 'true');
  document.querySelector('.tabs .wrap')?.prepend(marker);
  readGoal();
  jump();
  document.querySelectorAll<HTMLElement>('.tabs button:not(.move)').forEach((e, i) =>
    e.style.setProperty('--bob', (0.72 * Math.sin(i * 0.95) + 0.28 * Math.sin(i * 2.2)).toFixed(2)));
}

/** Sends the marker to the chosen group. `atOnce`: without the pull. */
export function moveMarker(atOnce = false) {
  readGoal();
  if (atOnce || calm.matches) jump();
}

export function stepMarker(d: number) {
  const forward = goalL + goalR > edges.left + edges.right, pullL = forward ? 190 : 420, pullR = forward ? 420 : 190;
  edges.speedL += (pullL * (goalL - edges.left) - 1.7 * Math.sqrt(pullL) * edges.speedL) * d;
  edges.speedR += (pullR * (goalR - edges.right) - 1.7 * Math.sqrt(pullR) * edges.speedR) * d;
  edges.left += edges.speedL * d;
  edges.right += edges.speedR * d;
}

/** Says whether it is still on its way. */
export function drawMarker() {
  const going = Math.abs(edges.speedL) + Math.abs(edges.speedR) + Math.abs(goalL - edges.left) + Math.abs(goalR - edges.right) > 0.05;
  if (going) draw();
  return going;
}
