// Where the camera stands, by place on the page.
import { calm } from '../shared.ts';
import { ease, mix, type Vec3 } from './maths.ts';
import { home, size, topOf } from './page.ts';
import { tourView } from './tour.ts';

export interface Shot {
  /** The place on the page it belongs to (px). */
  y: number;
  /** Angle round the pieces, distance, eye height. */
  angle: number; far: number; up: number;
  /** Slides the picture inside the frame. */
  slideX: number; slideY: number;
  /** 1: the pieces are pulled up out of the picture. */
  lifted: number;
  /** Which cable the lamps hang on: 0 hero, 1 jobs (its camera is in tour.ts), 2 gallery. */
  rigged: number;
  /** 1 while the pieces hang between the words and the app. */
  hero: number;
  /** 1 while the lamps point at Manbun's name. */
  meet: number;
}
export interface View {
  eye: Vec3; forward: Vec3; right: Vec3;
  /** Half the height of the picture at a distance of 1. */
  tan: number;
  aspect: number;
  /** From the page to the stage: a point `d` away behind a pixel. */
  at(x: number, y: number, d: number): Vec3;
  /** And back. */
  to(p: Vec3): [x: number, y: number, d: number];
}
/** Places on the home page, measured from its top (px). From `jobs` to `end` "Who does what" is pinned. */
interface Places { bench: number; open: number; slot: number; meet: number; library: number; install: number; jobs: number; end: number }

export let shots: Shot[] = [];
export let places: Places | null = null;
/** From which place on which lamps lead. */
export let cues: { from: number; lamps: number[] }[] = [];
/** Where on the stage Manbun is: over the last letters of its name. */
export let manbunSpot: Vec3 = [0, 1, 0];

export const fieldOfView = () => size.small ? 0.72 : 0.6;

export function readPlaces() {
  const list = home ? homeShots(home) : galleryShots();
  shots = list.map(s => ({ hero: 0, meet: 0, lifted: 0, ...s })).sort((a, b) => a.y - b.y);
  const meet = home && shots.find(s => s.meet);
  if (home && meet) {
    const box = home.name.getBoundingClientRect();
    manbunSpot = viewOf(meet).at(box.left + box.width * 0.7, box.top + scrollY - meet.y, meet.far - 0.8);
  }
}

type ShotPlan = Omit<Shot, 'hero' | 'meet' | 'lifted'> & Partial<Shot>;

/** Behind the cards of the gallery the camera stands still: they are what people came for. */
function galleryShots(): ShotPlan[] {
  const { small } = size;
  const shot: ShotPlan = { y: 0, angle: -0.13, far: small ? 12.1 : 12.7, up: 1.9, slideX: small ? 0.1 : 0.29, slideY: small ? -0.2 : -0.16, lifted: 1, rigged: 2 };
  return [shot, { ...shot, y: 1 }];
}

function homeShots(page: NonNullable<typeof home>): ShotPlan[] {
  const { small, height: H } = size;
  const middle = (e: HTMLElement) => topOf(e) + e.offsetHeight / 2 - H / 2;
  const at = places = {
    bench: topOf(page.bench), open: topOf(page.openStage),
    slot: topOf(page.compare) + page.compare.offsetHeight * 0.5, meet: middle(page.meet),
    library: topOf(page.library), install: topOf(page.install), jobs: topOf(page.jobs), end: topOf(page.jobs) + page.jobs.offsetHeight - page.rig.offsetHeight,
  };
  cues = [
    { from: at.meet - H * 0.55, lamps: [0, 3, 8, 9, 14] },
    { from: at.library - H * 0.5, lamps: [1, 5, 7, 10, 12, 2] },
    { from: at.install - H * 0.6, lamps: [4, 6, 8, 11, 13, 14] },
  ];
  const opening: ShotPlan[] = small ? [
    { y: 0, angle: 0, far: 12.5, up: 1.7, slideX: 0, slideY: -0.55, rigged: 0, hero: 1 },
    { y: Math.max(200, at.bench - H * 0.78), angle: 0.16, far: 12, up: 1.6, slideX: -0.12, slideY: -0.06, rigged: 0, hero: 0.6 },
    { y: at.open - H * 0.4, angle: -0.14, far: 17, up: 1.7, slideX: -0.04, slideY: -0.12, lifted: 1, rigged: 0 },
  ] : [
    { y: 0, angle: 0, far: 9.6, up: 1.75, slideX: 0.13, slideY: -0.2, rigged: 0, hero: 1 },
    { y: at.open - H * 0.12, angle: -0.16, far: 8.7, up: 1.35, slideX: 0, slideY: -0.12, lifted: 1, rigged: 0 },
  ];
  return [
    ...opening,
    // The pieces leave with the first screen, out of the way of the live page, Manbun and the four demos, and come down again beside "Install the kit".
    { y: at.slot - H * 0.5, angle: small ? 0.5 : 0.34, far: 10.5, up: 2.2, slideX: -0.1, slideY: 0.2, lifted: 1, rigged: 0 },
    { y: at.meet, angle: -0.1, far: small ? 13 : 12.4, up: 1.5, slideX: small ? 0 : 0.42, slideY: -0.2, lifted: 1, rigged: 0, meet: 1 },
    ...[at.library + H * 0.2, at.install - H * 0.85].map(y => ({ y, angle: 0.5, far: small ? 13 : 12, up: 2.4, slideX: small ? 0 : -0.3, slideY: 0.05, lifted: 1, rigged: 0 })),
    ...[at.install - H * 0.22, at.jobs - H * 0.5].map(y => ({ y, angle: -0.34, far: small ? 12 : 10.4, up: 1.5, slideX: small ? -0.1 : 0.62,
      slideY: small ? 0 : -0.2, rigged: 0 })),   // and stay until the section is read
    { y: at.jobs - H * 0.1, angle: 0, far: 0, up: 0, slideX: 0, slideY: 0, lifted: 1, rigged: 1 },   // from here on tour.ts has the camera
  ];
}

/** How far the picture belongs to "Who does what": 1 while the lamps hang on its cable. */
export const tourShare = (shot: Shot) => Math.max(0, 1 - Math.abs(shot.rigged - 1));

/** The camera for this place on the page. */
export function shotAt(y: number): Shot {
  const now = (shot: Shot) => shot.rigged === 1 ? { ...shot, ...tourView(Math.tan(fieldOfView() / 2), calm.matches) } : shot;
  let i = 0;
  while (i < shots.length - 2 && y > shots[i + 1].y) i++;
  const a = now(shots[i]), b = now(shots[i + 1]), k = ease((y - a.y) / Math.max(1, b.y - a.y));
  const shot = {
    y: mix(a.y, b.y, k), angle: mix(a.angle, b.angle, k), far: mix(a.far, b.far, k), up: mix(a.up, b.up, k),
    slideX: mix(a.slideX, b.slideX, k), slideY: mix(a.slideY, b.slideY, k), lifted: mix(a.lifted, b.lifted, k),
    rigged: mix(a.rigged, b.rigged, k), hero: mix(a.hero, b.hero, k), meet: mix(a.meet, b.meet, k),
  };
  // Before and after the time it is pinned, the picture goes along with the page, so the lamps keep their names.
  if (places) shot.slideY -= 2 * (Math.max(0, places.jobs - y) + Math.min(0, places.end - y)) / size.height * tourShare(shot);
  return shot;
}

export function viewOf(shot: Shot): View {
  const { width: W, height: H } = size, { far, slideX, slideY, angle } = shot, sin = Math.sin(angle),
    cos = Math.cos(angle);
  const eye: Vec3 = [sin * far, shot.up, cos * far], forward: Vec3 = [-sin, 0, -cos], right: Vec3 = [cos, 0, -sin];
  const tan = Math.tan(fieldOfView() / 2), aspect = W / H;
  return {
    eye, forward, right, tan, aspect,
    at(px, py, d) {
      const x = (px / W * 2 - 1 - slideX) * d * tan * aspect, y = (1 - py / H * 2 - slideY) * d * tan;
      return [eye[0] + right[0] * x + forward[0] * d, eye[1] + y, eye[2] + right[2] * x + forward[2] * d];
    },
    to(p) {
      const x = p[0] - eye[0], y = p[1] - eye[1], z = p[2] - eye[2], d = x * forward[0] + z * forward[2];
      return [((x * right[0] + z * right[2]) / (d * tan * aspect) + slideX + 1) / 2 * W, (1 - y / (d * tan) - slideY) / 2 * H, d];
    },
  };
}
