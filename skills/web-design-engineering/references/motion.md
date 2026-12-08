# Motion design

Motion earns its place by explaining change, confirming action, directing attention or expressing a specific authored experience. High-frequency controls should not delay usability. Start by removing purposeless motion. Specify trigger, state, affected elements, properties, duration, easing, interruption, exit and reduced-motion alternative. Prefer the simplest existing mechanism; no new library solely for a fade.

Timing starting points, not hard gates: press 100–160 ms, small popover 125–200 ms, dropdown 150–250 ms, modal/drawer 200–500 ms. Adjust to distance, task, device and brief. Enter with responsive acceleration/deceleration suited to intent; spring when continuous gesture or interruption warrants it. Avoid choreographing parent and children redundantly. Overlap independent elements; sequence only when cause, reading order or spatial relation requires it. High-frequency lists shouldn't stagger. Marketing sequences may be longer if they do not obstruct use.

Prefer transform/opacity where appropriate, verify actual layout/paint/composite behavior; not all transforms guarantee smoothness. Avoid per-frame state rerenders, layout thrash, unrestricted will-change and excessive layers. 60 Hz frame interval 16.67 ms, 120 Hz 8.33 ms; measure real device/rendering trace before performance claims. Ensure rapid toggles, reverse, cancellation, focus, touch vs hover, keyboard and reduced-motion paths preserve meaningful feedback. Don't globally erase state cues. Animated 3D/canvas needs its own measured budget and fallback; CSS rules alone cannot certify it.

No runtime bootstrap or browser automation is imported. Use only existing separately authorized tools and report unavailable measurements.
