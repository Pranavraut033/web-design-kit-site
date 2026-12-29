// How Manbun is drawn: the outline of the letters that are the ground, the head, the trunk and the colours.
import type { Vec3 } from '../lamps/maths.ts';

/** How high the ink of a letter stands, 1/100 em per 1/40 em of width, measured in the font of the heading (weight 800). */
export const TOPS: Record<string, string> = {
  M: '0 0 0 66 66 66 66 66 66 66 66 66 65 58 51 44 38 31 24 19 26 33 40 47 54 61 66 66 66 66 66 66 66 66 66 0 0 0 0',
  a: '0 17 41 45 48 50 51 52 53 54 54 54 54 54 54 53 53 52 50 48 44 21 0 0',
  n: '0 0 53 53 53 53 53 53 37 44 48 51 52 53 54 54 54 54 53 52 51 48 44 31 0 0',
  b: '0 0 72 72 72 72 72 72 72 43 47 50 52 53 54 54 54 54 53 52 51 48 46 41 30 0',
  u: '0 0 53 53 53 53 53 53 53 15 13 12 12 12 14 18 53 53 53 53 53 53 53 0 0 0',
};

// The head, drawn twice with the same points: seen from the side, and from the front, where left and right are alike.
// Everything between is a mix of the two, and the other side is the mirror image, so turning never swaps a picture.
const PATHS = {
  bun: ['M162 48C146 34 150 6 173 2C196 -2 214 14 210 35C206 55 180 64 162 48Z', '108 16 88 0 98 -32 125 -32 152 -32 162 0 142 16 134 23 116 23 108 16'],
  coil: ['M172 40C165 27 175 14 189 17M180 43C192 42 199 35 198 26', '112 6 107 -8 113 -20 121 -22 138 6 143 -8 137 -20 129 -22'],
  earF: ['M88 104C86 96 76 94 74 103C73 114 78 128 85 127C88 126 89 118 88 104Z', '72 104 69 95 58 94 56 103 55 114 60 128 68 127 71 126 72 118 72 104'],
  face: ['M74 56C66 70 63 84 65 97C62 103 61 114 65 122C67 128 66 131 67 137C69 153 78 164 94 168C114 171 142 156 154 140L166 128L168 70L140 40L96 38Z', '72 62 66 74 65 86 66 97 65 103 65 114 67 122 68 128 69 131 70 137 75 156 98 170 125 171 152 170 175 156 180 137 183 122 184 97 178 62 125 38'],
  hair: ['M72 70C67 42 90 25 120 26C164 27 193 56 190 98C189 122 185 140 174 150C166 145 163 134 164 122L156 118C158 104 156 94 150 84C152 72 144 62 130 58C118 50 98 46 86 52C78 56 75 62 72 70Z', '69 116 56 68 80 22 125 22 170 22 194 68 181 116 181 116 181 116 181 116 178 112 176 104 176 98 176 98 175 84 172 76 165 70 154 60 140 57 125 57 110 57 96 60 85 70 78 76 74 84 69 116'],
  strands: ['M96 42C116 36 138 38 154 47M124 48C138 49 148 52 156 55M154 78C158 71 162 67 167 63', '88 55 95 42 104 35 113 31 125 49 125 43 125 39 125 35 162 55 155 42 146 35 137 31'],
  tie: ['M152 44C156 36 166 36 172 43C177 49 179 56 175 62C168 65 154 56 152 44Z', '106 23 107 15 116 14 125 14 134 14 143 15 144 23 138 31 112 31 106 23'],
  ear: ['M154 106C156 95 170 93 174 103C177 114 170 129 161 128C155 127 153 119 154 106Z', '178 104 181 95 192 94 194 103 195 114 190 128 182 127 179 126 178 118 178 104'],
  earLine: ['M161 106C166 102 170 107 166 114', '184 106 188 101 191 107 187 115'],
  eyeF: ['M70 98C72 87 92 86 95 98C94 110 74 111 70 98Z', '86 100 89 87 112 87 116 100 113 113 90 114 86 100'],
  eyeN: ['M108 99C110 85 138 84 142 99C139 113 112 114 108 99Z', '134 100 138 87 161 87 164 100 160 114 137 113 134 100'],
  browF: ['M69 84C76 77 86 76 95 80C97 84 94 87 91 86C84 83 77 84 72 88C69 89 67 86 69 84Z', '84 85 91 77 104 76 113 80 116 84 113 87 110 86 102 83 93 83 87 88 84 89 82 87 84 85'],
  browN: ['M107 78C117 68 134 66 146 74C149 78 146 81 143 80C132 75 121 77 112 84C108 86 104 82 107 78Z', '137 80 146 76 159 77 166 85 168 87 166 89 163 88 157 83 148 83 140 86 137 87 134 84 137 80'],
  noseShade: ['M101 94C99 106 96 114 101 126C93 129 85 127 87 120C92 112 98 104 101 94Z', '125 112 128 116 131 121 132 125 128 127 122 127 118 125 119 121 122 116 125 112'],
  nose: ['M100 92C98 104 89 113 85 121C84 128 93 130 100 127', '115 118 114 125 119 128 125 128 131 128 136 125 135 118'],
};
export type Part = keyof typeof PATHS;
const morph = ([side, front]: string[]) =>
  ({ commands: side.match(/[A-Z]/g) ?? [], side: (side.match(/-?\d+/g) ?? []).map(Number), front: front.split(' ').map(Number) });
export const headPart = Object.fromEntries(Object.entries(PATHS).map(([name, paths]) => [name, morph(paths)])) as Record<Part, ReturnType<typeof morph>>;

/** The jumper: height above the hip, then how far it reaches to the back, to the front, and to each side when seen from the front. */
export const TRUNK = [[-27, 26, 25, 27], [-18, 34, 31, 34], [4, 32, 31, 33], [34, 35, 29, 33], [62, 42, 27, 39], [84, 36, 23, 40], [98, 18, 14, 19]];

// The bones. A leg is never quite straight, and that is how far it reaches.
export const UPPER = 62, FORE = 62, THIGH = 88, SHIN = 88, REACH = (THIGH + SHIN) * 0.982, TALL = 189;

export const INK = '#2B1022', PAPER = '#FFF6E6', NIGHT = '#071022', CABLE = '#8FA9C6', LID = '#EBB07C';
export const RED: Vec3 = [228, 85, 63], RED_SHADE: Vec3 = [181, 52, 47], RED_LIT: Vec3 = [247, 132, 99];
export const LEG: Vec3 = [146, 38, 54], LEG_SHADE: Vec3 = [104, 26, 44], LEG_LIT: Vec3 = [192, 66, 74];
export const SKIN: Vec3 = [246, 197, 146], SKIN_SHADE: Vec3 = [224, 154, 102], SKIN_LIT: Vec3 = [255, 222, 180];
export const SHOE: Vec3 = [240, 194, 90], SHOE_SHADE: Vec3 = [196, 146, 58];
