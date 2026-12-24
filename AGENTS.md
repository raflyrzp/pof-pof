# Pof-Pof Project Rules

Project-wide rules for designing, building, and auditing **Pof-Pof** — a mobile-first, handcrafted cozy winter-night interactive web toy.

Consult installed skills in `.agents/skills/` before visual design, procedural art, or UI review:
- `.agents/skills/frontend-design/SKILL.md`
- `.agents/skills/algorithmic-art/SKILL.md`
- `.agents/skills/web-design-guidelines/SKILL.md`

## 1. Anti-AI-Slop Visual & Art Direction
- Forbid generic AI template aesthetics: purple-neon/cyan cyberpunk gradients, harsh black drop shadows, heavy opaque glassmorphism cards, generic pill gradient buttons, and UI emoji spam.
- Forbid sterile default fonts (`Arial`, `Inter`, `Roboto`). Pair warm organic display/UI typography (`Fredoka` or `Quicksand`) with handwritten Polaroid lettering (`Caveat`) and clean system fallbacks.
- Forbid sterile geometric Canvas primitives (such as flat `#ffffff` `arc()` circles). Render indie-illustrated depth: subtle procedural paper/snow grain texture, slightly imperfect soft organic curves, soft ice-blue contact shadows (`#9eb8d9`), and warm golden rim lighting from lanterns and the crescent moon.

## 2. Strict Theme Rule (Zero Christmas)
- Strictly forbid any Christmas motifs: no Santa hats, no red-green Christmas color schemes, no decorated evergreen/Christmas trees, no candy canes, no gift boxes, no jingle bells, no holiday ornaments.
- Keep 100% focus on a serene, warm, neutral snowy winter night: crescent moon, glass lanterns, aurora ribbons, layered snow hills, stars, snowmen, cozy winter knitwear, and a snow cat.

## 3. Motion & Tactile Craft
- Avoid linear/robotic animations. Use soft spring physics (stiffness + damping), velocity-driven squash & stretch on landing, and organic easing across snowballs, snowmen, aurora, snow cat, thought bubbles, and pop-up cards.
- Drive Canvas animation with `requestAnimationFrame` and clamped delta time (`dt`) so motion speed stays identical across 60Hz and 120Hz displays.
- Respect `prefers-reduced-motion` for non-essential ambient motion and CSS transitions.
- Use Pointer Events with `touch-action: none` on the Canvas and full `devicePixelRatio` scaling; keep `viewport` zoom-accessible (never `user-scalable=no`).

## 4. Audio Craft
- Synthesize all procedural audio (Web Audio API) with warm, gentle timbre: low-pass/band-pass filtered noise and soft attack/release envelopes to eliminate digital clicks or pops.
- Forbid raw `square` or `sawtooth` oscillators that produce harsh retro beeps.

## 5. Ultra-Minimalist Copywriting & UI
- No hero banner, fake loading screen, "Start Game" button, long tutorial modal, score counter, or noisy badges. Opening the page immediately reveals the live winter world.
- Write relaxed, warm, concise, natural Indonesian copy. No placeholder filler.
- Follow `web-design-guidelines`: semantic `<button>` elements, `aria-label` on icon buttons, visible `:focus-visible` styles, safe-area insets, explicit image dimensions, `Intl.DateTimeFormat`, typographic ellipsis `…`, and explicit CSS `transition` properties (never `transition: all`).

## 6. Code Hygiene & Agent Boundaries
- NEVER run `git commit` or `git push` automatically.
- Keep code clean, structured, and lightweight: standalone static web app (`index.html`, `styles.css`, `app.js` with high-DPI HTML5 Canvas and procedural Web Audio API, plus `./assets/` with graceful Canvas/SVG fallback).
- Omit obvious or section comments; add concise inline comments only for physics formulas, audio synthesis, or genuinely non-trivial logic.
