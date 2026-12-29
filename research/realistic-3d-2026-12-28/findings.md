# Realistic 3D on the web: research, 28 December 2026

Made by five readers, one writer and one checker. Nothing was rendered. **Read the corrections first: where they differ from the draft below, they win.** Values marked "Start" are judgement.

## Corrections from the check

- **Part B1: 'Heavier pieces swing slower and later.'**
  - Problem: Wrong physics, and it contradicts Part A's own 'Length sets the tempo'. A pendulum's period does not depend on its mass. The wires are drawn up to y = 11 from pieces at about y 0.4 to 2.7, so they are roughly 8 to 10 units long. If a unit is a metre, that is a period of about 6 s. A panel on two parallel wires mostly drifts sideways and hardly tilts in that plane.
  - Instead: Write: 'Longer wires swing slower. Heavier pieces react less to a gust or knock and keep swinging longer.' Compute the tempo from the wire length, or choose a shorter length on purpose and say so. Expect sideways drift with little tilt.
  - Source: Repo: site/lamps.js up2() (tube to y = 11) and the APART positions. Period 2*pi*sqrt(L/g) is standard physics; the two-wire behaviour is my inference.
- **Part B5: 'Draw every frame while something moves; keep the idle rate.'**
  - Problem: The diagnosis is right (I calculate 45 pictures a second at 90 Hz and 50 at 100 Hz), but the fix makes the page worse. At 120 Hz it doubles the GPU work of a scene with 16 lamps, haze and glow. The code caps the rate on purpose ('about 60 pictures a second, also on a faster screen'). The slowdown guard only counts gaps over 24 ms, so it would not notice 120 dropping to 60. The lamps always have a small drive, so 'something moves' is nearly always true until the 2 s idle rule applies.
  - Instead: Keep a cap near 60, but choose a whole-number divisor of the measured refresh rate: every frame up to about 100 Hz, every second frame at 120 and 144, every third at 165. Measure frame time before and after. Blending the last two physics states is still good advice.
  - Source: Repo: site/lamps.js, STEP/FULL_MS/IDLE_MS/REST_MS constants, frame() and judge(). The arithmetic is mine.
- **Part B5: 'The camera jumps with each wheel step. Try a follow of 0.08 to 0.12 s, but none where names must stay on the cable.'**
  - Problem: Risky. The page is ordinary HTML that scrolls natively, and the scene is placed from measured HTML positions. A camera that lags the scroll makes objects slide against all the text they were fitted around, not only the cable names. Browsers may already smooth wheel scrolling, so this can become a second smoothing layer, which Part A section 5.3 forbids.
  - Instead: Move it to 'only if a recording shows the jump'. If used, smooth only orbit and drift, never the part that lines objects up with page content. Record with a real wheel and a trackpad.
  - Source: Repo: site/lamps.js draw() (shot(scrollY), getBoundingClientRect boxes); look-outside/references/stage-layout.md section 1. Browser smoothing is general knowledge, not checked.
- **Part B4: 'turn the 8 samples per pixel' and 'leave each can out of its own lamp's view'.**
  - Problem: Rotating only 8 samples per pixel swaps banding for grain. The scene has multisampling but no temporal smoothing, so grain can crawl on moving pieces. Separately, each lamp's view starts at 0.5 units, while its can, flaps and fork lie within about 0.5 units of the lamp, so they already appear to be clipped out.
  - Instead: Try distance-based blur first. Add per-pixel rotation only if a recording shows no crawling grain. Replace the can warning with: 'other lamps' cans and forks can now cast into this view; each lamp's own can should already be nearer than the 0.5 near limit; confirm on screen.'
  - Source: Repo: site/lamps.js seenSoft(), M.lens(half * 2.4, 1, 0.5, 26), can and yoke geometry. Not rendered.
- **Start: normalBias 0.02 (with section 3.4: one unit is one metre).**
  - Problem: normalBias is an offset in world units: the shader adds worldNormal * shadowNormalBias to the world position. In a metre scene that is 2 cm. On a 10 cm product it visibly shifts or detaches the shadow, which undoes the contact advice.
  - Instead: Scale it to the object or shadow texel: start near 0 and raise it until the stripes go, staying around one to two texels (shadow camera width divided by map size). Also set the shadow camera's near and far: the directional-light default is a 10 x 10 unit box, near 0.5, far 500, which is far too large for a small object. The texel rule is common practice, not a sourced number.
  - Source: https://raw.githubusercontent.com/mrdoob/three.js/r188/src/renderers/shaders/ShaderChunk/shadowmap_vertex.glsl.js ; .../r188/src/lights/LightShadow.js ; .../r188/src/lights/DirectionalLightShadow.js
- **'[Cap the pixel ratio](responsive.html) before cutting shadows or materials.'**
  - Problem: The linked page does not say this. It calls renderer.setPixelRatio 'strongly NOT RECOMMENDED' and suggests setting the drawing size yourself, with a cap on the total pixel count (default 3840 x 2160) for fractional display scaling. It gives no order against shadows or materials.
  - Instead: Cite it for 'set the drawing size yourself and cap total pixels'. Mark the ratio values and the order as our judgement.
  - Source: https://threejs.org/manual/pages/responsive.html
- **'Pixel ratio: forums say 2, our build used 1.5.'**
  - Problem: Incomplete. The build caps at 1.5 and then multiplies by 0.8 when the screen ratio is above 1.2, so dense screens get 1.2. stage-layout.md already says '1.5 there, and 1.2 in practice on dense screens'. 'Forums say 2' has no source.
  - Instead: Say 'our build used 1.2 on dense screens (cap 1.5)', and link the forum claim or mark it 'practice'.
  - Source: Repo: site/lamps.js targets(); skills/look-outside/references/stage-layout.md section 7
- **'await renderer.compileAsync(scene, camera)' as the general warm-up step.**
  - Problem: The method exists and needs lights and environment set first, as the draft says. But tone mapping and output colour space, which are part of the shader choice, depend on the current render target. With EffectComposer the scene is drawn into a target, so compiling for the canvas prepares the wrong shader variant and the first real frame can still stall.
  - Instead: Without post-processing: as written. With EffectComposer: set the composer's render target before compiling, or rely on one hidden composer.render(). Name the texture call: renderer.initTexture(texture).
  - Source: https://raw.githubusercontent.com/mrdoob/three.js/r188/src/renderers/WebGLRenderer.js (compile, compileAsync, initTexture and the toneMapping/colorSpace selection). The stall is my inference from that code.
- **'With EffectComposer, finish with OutputPass.'**
  - Problem: Correct but incomplete. EffectComposer's default target is HalfFloat with no samples set, and render targets default to 0 samples. Adding bloom therefore silently removes the canvas's edge smoothing, and jagged edges are among the clearest 'fake 3D' signs.
  - Instead: Add: 'pass EffectComposer your own HalfFloatType render target with samples: 4, or end with SMAAPass'. The value 4 is judgement.
  - Source: https://threejs.org/manual/pages/color-management.html (OutputPass); https://raw.githubusercontent.com/mrdoob/three.js/r188/examples/jsm/postprocessing/EffectComposer.js ; .../r188/src/core/RenderTarget.js
- **'Use Timer; Clock is deprecated.'**
  - Problem: True (deprecated since r183), but a plain swap breaks the animation: Timer only advances when timer.update() is called each frame. Its protection against a jump after a hidden tab needs timer.connect(document).
  - Instead: Add: 'call timer.update(timestamp) once per frame and timer.connect(document) once'.
  - Source: https://raw.githubusercontent.com/mrdoob/three.js/r188/src/core/Timer.js
- **'Collides, stacks, gets thrown: an engine, loaded late. Start with Rapier (Apache-2.0).'**
  - Problem: The licence is right for the JavaScript package (npm and the manual's Rapier.js entry say Apache-2.0; the manual's separate engine entry says MIT, but its repository licence is Apache 2.0). Two traps are missing. The ready-made three.js RapierPhysics add-on loads the engine from cdn.jsdelivr.net, which breaks the kit's rule against scripts from other companies' servers. It also steps with min(delta, 1/30), not the fixed step section 5.1 asks for. And the size is not mentioned: I measured about 1.2 MB with Brotli and 1.6 MB with gzip for rapier3d-compat 0.21.0.
  - Instead: Say: 'Use the npm package from the site's own files, not the RapierPhysics add-on. It costs about 1.2 MB compressed, so only use it when the collision is the point of the page.'
  - Source: https://raw.githubusercontent.com/mrdoob/three.js/r188/examples/jsm/physics/RapierPhysics.js ; https://registry.npmjs.org/@dimforge/rapier3d-compat ; https://threejs.org/manual/pages/physics.html ; repo tech-guardrails.md
- **'Glass needs something behind it.'**
  - Problem: Too vague for a marketing page. Transmission samples a picture of the 3D scene's own opaque objects. On a see-through canvas over HTML, the glass cannot bend or show the page behind it. It also adds an extra render pass.
  - Instead: Write: 'Glass only shows what is inside the 3D scene, never the web page behind the canvas. Put a backdrop in the scene, and expect an extra pass each frame.'
  - Source: https://raw.githubusercontent.com/mrdoob/three.js/r188/src/renderers/WebGLRenderer.js renderTransmissionPass; https://threejs.org/docs/pages/MeshPhysicalMaterial.html
- **'With WebGLRenderer, bake occlusion into aoMap.'**
  - Problem: The removal of GTAOPass, SAOPass and SSAOPass is confirmed. But the same r188 notes say occlusion is now noticeably weaker on bright and metallic surfaces and advise re-baking or darkening an aoMap. aoMap also affects only indirect light, so it will not darken joins lit by the key light.
  - Instead: Add: 'in r188 a baked aoMap looks weaker on light or metal parts, so bake it darker; it only affects environment and ambient light'.
  - Source: https://github.com/mrdoob/three.js/wiki/Migration-Guide (187 to 188); https://raw.githubusercontent.com/mrdoob/three.js/r188/src/renderers/shaders/ShaderChunk/aomap_fragment.glsl.js
- **'Khronos Neutral keeps product colours... Exact colour: Neutral.'**
  - Problem: Overstated. The specification promises exact base colour only for a shiny non-metal facing the camera, under uniform white light, with linear values between 0.08 and 0.8. A warm key light or a coloured environment changes the colour under any tone mapper.
  - Instead: Write: 'Closest to the given colour: Neutral, with white, even light. No tone mapper guarantees a match.' Never promise the owner an exact match.
  - Source: https://github.com/KhronosGroup/ToneMapping/blob/main/PBR_Neutral/README.md ; https://modelviewer.dev/examples/tone-mapping
- **setFocalLength 50 to 85 for products (no further note).**
  - Problem: setFocalLength works out the vertical angle once, from the aspect ratio at that moment. Its film height is 35 divided by the aspect ratio in landscape and 35 in portrait. If it is called before the aspect is set, or not again after a resize, the framing is wrong. On a narrow phone the product can also be cut off at the sides.
  - Instead: Add: 'set camera.aspect first, call setFocalLength again on every resize, and move the camera back on portrait screens until the object fits'.
  - Source: https://raw.githubusercontent.com/mrdoob/three.js/r188/src/cameras/PerspectiveCamera.js
- **Section 1: nobody touches it: photo or pre-rendered video; scroll only: image sequence.**
  - Problem: Reasonable judgement, but often unusable for this audience. A non-technical owner usually has no offline render, and the agent can only make one if a tool such as Blender is installed. A long image sequence can also be heavy on phones. Taken literally, the list steers away from the realistic 3D the owner asked for.
  - Instead: Add: 'If no photo, footage or offline renderer is available, say so and use a small real-time scene with a still fallback.' Require the total weight of a sequence to be reported and give phones a still or a shorter set.
  - Source: My judgement; repo site-media/references/commands.md already asks for the total weight.

## Missing from the draft

Most useful additions, in order:
1. A short working order for the agent: get light, shadow, contact and edges right on ONE object in plain grey, then materials, then movement, then effects. The sections imply this, but section 6 only tests it afterwards.
2. Edge smoothing (antialiasing) is never mentioned, although adding effects removes it.
3. Pause control. WCAG 2.2.2 asks for a way to pause, stop or hide movement that starts by itself, runs over five seconds and sits beside other content (https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html). The kit's tech-guardrails.md has the rule, but the draft's 'already covered' list does not point there. Drifting cameras, idle sway and turning products all trigger it.
4. A line saying install permission, self-hosting and loading budget are in marketing-website/references/tech-guardrails.md. The guide introduces three.js and Rapier without that link.
5. A warning that AmbientLight and HemisphereLight in r188 also add reflections. The caller notes mention AmbientLight, but the guide does not. The release notes suggest lowering a fill light used with an environment map.
6. The contact shadow example re-renders its shadow and blurs it twice every frame. For a still object, render it once or use a fixed texture.
7. Part B2 should say that brass set to metal = 1 loses its diffuse colour and will look dark until the reflected room is richer, so the two changes must be judged together. STEEL is also in between at 0.9.
8. Part B should say which file ships: the current index.html loads site/lamps.js; the Astro version imports old-lamps.js.

Not checked: nothing was rendered, no phone or browser was used, the forum claim was not traced, the draft's word count was not verified, and the 'Start:' values have no source beyond judgement.

---

# PART A: guide draft (about 1,090 words)

# 3D that looks real and moves well

Checked against three.js r188 (21 December 2026). "Start:" marks a number to begin from: our judgement, not yet tested in a scene. "Practice" means common craft with no source found. Pin the exact three.js version: lighting and class names change [between releases](https://github.com/mrdoob/three.js/wiki/Migration-Guide).

Already covered, not repeated here: light, depth and forces (`look-outside/SKILL.md`, section 5); scene around words, fallbacks, frame budget (`look-outside/references/stage-layout.md`); recording motion (`look-outside/SKILL.md`, section 6); image sequences and GLB compression (`site-media/references/commands.md`).

## 1. Decide

Use the first line that fits (our judgement):

1. **Nobody turns or touches it:** photo or pre-rendered video. Offline rendering gives the best light for the least risk.
2. **It moves only with the scroll, on one path:** image sequence.
3. **The visitor turns, opens, recolours or pushes it, or it must fit itself around live text:** real-time 3D.

Boxes, bottles, lamps and signs can be built in code. Faces, animals, plants, draped cloth and food cannot: use footage or a proper model. Test: is the plain grey outline recognisable? If not, change route.

For real-time, use `WebGLRenderer`. The manual still calls `WebGPURenderer` [experimental](https://threejs.org/manual/pages/webgpurenderer.html).

## 2. Light first

1. **Colour.** Colour textures get `SRGBColorSpace`; roughness, metalness, normal and occlusion maps do not ([manual](https://threejs.org/manual/pages/color-management.html)). With `EffectComposer`, finish with `OutputPass`.
2. **Something to reflect.** Set `scene.environment`; the docs recommend an environment map [for best results](https://threejs.org/docs/pages/MeshStandardMaterial.html). No download: `RoomEnvironment` through `PMREMGenerator`. Real place: a CC0 HDRI (`site-media/references/sources-and-licences.md`) with `HDRLoader`. Product look: a tiny scene of large glowing panels with dark gaps. Start: `environmentIntensity` 0.3 to 0.6 beside a key light, 1 alone.
3. **One key light** casting the shadow, from the same side as the brightest reflection. Start: `DirectionalLight` 2 to 4, 45 degrees to the side. No `AmbientLight`: it [flattens shape](https://threejs.org/manual/pages/lights.html).
4. **Shadow.** Off by default. Fit the shadow camera tightly, because a larger area is [blockier](https://threejs.org/manual/pages/shadows.html). Start: map 1024 on phones, 2048 on desktop, `normalBias` 0.02.
5. **Contact.** Add a small dark, soft patch where things touch: a [blurred texture on a plane](https://threejs.org/manual/pages/shadows.html), or the [contact shadow example](https://threejs.org/examples/#webgl_shadow_contact). Start: opacity 0.4 to 0.7.
6. **Tone mapping and exposure.** The default is [none](https://threejs.org/docs/pages/WebGLRenderer.html). Start: exposure 1. Then correct the lights, not the exposure.
7. **Lens.** Start: `setFocalLength` 50 to 85 for products, 24 to 35 for rooms (practice).

If nothing moves, bake the light in Blender. It gives bounced light and soft shadows at little cost, but nothing relights (practice).

Bloom, focus blur and grain come last.

## 3. Materials and models

1. **No razor edges.** Rounded edges catch highlights (practice). `RoundedBoxGeometry`, or `LatheGeometry` with rounded corners in the profile. Start: radius 1 to 3% of the shortest side. Its default, 0.1, is 10 cm in a metre scene.
2. **Uneven roughness.** Vary it with one large and one fine noise. Start: base value plus or minus 0.05 to 0.15.
3. **Metal is 0 or 1,** not between ([Filament](https://google.github.io/filament/Filament.md.html)). Avoid pure black and white base colours.
4. **True size.** One unit is one metre, for physics and textures too ([Khronos](https://github.com/KhronosGroup/3DC-Asset-Creation/blob/main/asset-creation-guidelines/RealtimeAssetCreationGuidelines.md)).
5. **One special layer at most** ([options](https://threejs.org/docs/pages/MeshPhysicalMaterial.html)): `clearcoat` for lacquer, `sheen` for cloth, `transmission` with `thickness` for glass, never low `opacity`. Glass needs something behind it.
6. **Small differences** between repeated objects. Start: 1 to 3 degrees, fixed random seed.

Start, roughness: polished metal 0.05 to 0.15, brushed metal 0.25 to 0.4, satin plastic 0.35 to 0.5, raw wood 0.6 to 0.8.

## 4. Movement and physics

Choose the smallest tool (our judgement):

- **Follows, tilts, hangs:** a hand-written spring or pendulum.
- **Same fall every visit:** bake it to keyframes. Blender's glTF export [ignores physics](https://raw.githubusercontent.com/KhronosGroup/glTF-Blender-IO/main/docs/blender_docs/scene_gltf2.rst) otherwise.
- **Collides, stacks, gets thrown:** an engine, loaded late. Start with Rapier (Apache-2.0). The manual lists cannon-es and Ammo.js as [no longer maintained](https://threejs.org/manual/pages/physics.html).

Then:

- **Floaty?** Check size first: oversized things seem to fall [in slow motion](https://rapier.rs/docs/user_guides/javascript/common_mistakes). Then damping: linear damping [looks like floating](https://box2d.org/documentation/md_simulation.html). A 1 m drop takes 0.45 s.
- **Spring,** mass 1. Start: stiffness 170, damping 26 (firm); 60 and 8 (soft).
- **Pendulum.** Length sets the tempo: 0.25 m swings in 1 s, 1 m in 2 s. Push its speed; never set its angle.
- **Loose parts** lag, overshoot and settle last.
- **Bounce low.** Start: 0.05 to 0.2, rubber 0.6.
- **Everything comes to rest.**

## 5. Smooth

1. **Fixed step, blended drawing.** Draw between the last two physics states, or [it stutters](https://gafferongames.com/post/fix_your_timestep/). Cap long frames. Start: 0.1 s.
2. **Follow by time, not by frame:** [`MathUtils.damp`](https://threejs.org/docs/pages/MathUtils.html), never a fixed `lerp`. Start: lambda 3 for camera, 5 for object, 10 for pointer. Use `Timer`; `Clock` is deprecated.
3. **One smoothing layer** between scroll and camera.
4. **Fewer pixels first.** [Cap the pixel ratio](https://threejs.org/manual/pages/responsive.html) before cutting shadows or materials.
5. **Prepare before showing.** Set the lights, then `await renderer.compileAsync(scene, camera)`, upload textures, draw one hidden frame, fade in.
6. **Freeze still shadows:** [`shadowMap.autoUpdate = false`](https://threejs.org/docs/pages/WebGLRenderer.html), then `needsUpdate` after a change.

## 6. Check

1. Find a photo of the real object in similar light. Put it beside the render at the same size and compare shadow edges, darkest spot, highlight shape, then both in grey.
2. From one camera, save: environment only; plus key and shadow; plus contact; plus effects. It should convince by the third.
3. Crop each material. Can someone name it?
4. Turn the object: a highlight must travel and break up slightly.
5. Hide the contact shadow. No difference means it was too weak.
6. Read recorded frames of a start, a release and a stop.
7. Run at 30, 60 and 120 updates a second: same path, same settling time.
8. Headless Chrome proves neither phone speed nor feel. Without a real phone, write "not tested on a phone".

## 7. Ask the owner, one at a time

- "Should visitors turn or touch it, or only watch?"
- "Do you have a 3D file, or can you photograph the real thing from all sides?"
- "Which photo shows the look you want?"
- "Must the colour match exactly, or may the light change it?"

## Where sources disagree

- **Tone mapping:** Khronos Neutral [keeps product colours](https://github.com/KhronosGroup/ToneMapping/blob/main/PBR_Neutral/README.md); AgX and ACES give more mood but [lose saturation](https://modelviewer.dev/examples/tone-mapping). Exact colour: Neutral.
- **Pixel ratio:** forums say 2, our build used 1.5. Start: 1.5 on phones, 2 on desktop, lower if frames slip.
- **Physics rate:** engines default to 60, our guide says 120. Either works once blended.
- **Old tutorials:** `PCFSoftShadowMap` now falls back to `PCFShadowMap`, which is soft. `RGBELoader` is `HDRLoader`. `GTAOPass`, `SAOPass` and `SSAOPass` [are gone](https://github.com/mrdoob/three.js/wiki/Migration-Guide); with `WebGLRenderer`, bake occlusion into `aoMap`.

---

# PART B: the 5 changes that would improve our existing scene most

The scene is hand-written WebGL2 without three.js; none of this needs a library. I read the code for each point but did not render the scene. The order and all "try" values are judgement. Line numbers are for `site/lamps.js`. `site/src/scripts/old-lamps.js` differs only by one import and one changed line, so apply each change to whichever file ships, or to both.

1. **Make the hanging pieces really hang.** The lamps have a true damped swing (lines 306-312). The pieces, which are the main objects, only follow scroll curves plus two tiny sine waves (lines 638-642), and their wires are drawn straight up from the moving corners (lines 726-728). Give the panel, toggle and slider their own swing state inside `step()`, pushed by the same `trail` gust, pointer and switch knock as the lamps. Turn them around the top of their wires and draw the wires to that fixed top. Heavier pieces swing slower and later. Fade the swing out as they join (`asm`). Risk: moving pieces make the lamps' shadow pictures redraw (lines 698, 718), so measure frame time.

2. **Give the materials a real room to mirror, and settle the brass.** `room()` (lines 450-452) is a blue gradient and one warm band, so no recognisable shapes slide across the gloss. Try a small blurred picture of the stage, rendered once, with clear bright lamp shapes and dark gaps. Do not count lamp highlights twice: direct light already draws them. In the same change set brass metalness (now 0.12) and lamp cans (0.3) to 0 for paint or 1 for metal (`SKIN`, line 520).

3. **Seat the parts on each other.** Ambient light has a fill of up to 0.20/0.17/0.14 on whatever faces the viewer (line 462), and nothing darkens the joins between knob and toggle, bars and button, or pieces and card. First lower that fill, then add a simple contact-shade value per part. Cheap, and it should reduce the "plastic toy" look.

4. **Make shadows sharp at contact, softer further away, and cast by more things.** The blur radius is one constant (`.0011`, line 443), against our own rule in `look-outside/SKILL.md`. Grow it with the distance between caster and surface, and turn the 8 samples per pixel. Only the pieces and page boxes cast shadows now (line 738). Add wires and lamp forks; leave each can out of its own lamp's view.

5. **Even out the pace.** Three small causes:
   - The 13 ms limiter (line 336) works out at 45 pictures a second on a 90 Hz screen and 50 on 100 Hz. Draw every frame while something moves; keep the idle rate.
   - The leftover physics time is unused (line 330). Blend the last two states when drawing.
   - The camera jumps with each wheel step (`shot(scrollY)`, line 688). Try a follow of 0.08 to 0.12 s, but none where names must stay on the cable.

**Next in line:** haze may bleach the pieces and the short ACES curve may shift brand colours (line 534). Judge this from fresh screenshots, because the only picture reviewed may be older than the code.

---

# Notes for the caller

- **Confirmed by me:** in the r188 source or migration guide: the `PCFSoftShadowMap` fallback, removed AO passes, `HDRLoader`, the `RoundedBoxGeometry` default and the `Clock` deprecation. On the manual pages: the physics-library maintenance notes and WebGPU's experimental label. All other linked claims rest on the five reports. Of those links I only checked that most of them load, not what they say.
- **r188 nuance:** `AmbientLight` now adds some reflection, so metal without an environment map is no longer black. It still gives no shapes to reflect, so the advice stands.
- **Dropped as weak or too narrow:** AI-generated models, Gaussian splats, live cloth, ropes, OffscreenCanvas, dust, grain and bloom numbers, detailed material tables, and the car showroom source (it returned 403 to me).
- **Assumed, not confirmed by the owner:** the order of effect, the three-way choice in section 1 and every "Start:" value.
- **Not checked:** nothing was built or rendered, no phone was used and no repo file was changed.
