# Web acceptance and evidence

Separate subjective critique from measured implementation. Record target revision, route/component, viewport, device/browser, theme and evidence type. Inspect baseline and result with current screenshots or separately authorized existing rendered evidence; list untested targets. Review hierarchy, distinctive visual direction, typography, contrast and reading flow; review keyboard/focus, pointer, zoom, touch, responsive overflow, input/error/loading/empty states, navigation and reduced motion. Verify functionality did not regress. Check layout shift, main-thread/frame trace and loading only where measured; no Lighthouse/WCAG certification based on source alone.

Report evidence per finding: location/state, observed or inferred, severity (blocking correctness/accessibility vs subjective preference), proposed fix and verification. Don't run a remote site scan, start/connect a dev server, launch a browser or install a detector from this skill. A host may perform separate user-authorized verification with its existing tools; otherwise report NOT RUN. User-approved captures may be enough for static appearance, not interactive behavior. Review actual diff and run existing authorized project checks using core verification skill.

## Screenshots and viewport matrix

Recorded user corrections across several projects: phone layouts left broken while desktop got attention, screenshots judged by overall impression, the user capturing one screen per round without knowing what was needed, engineering codes shown to non-engineers, and "nothing wrong" delivered where a design was asked for.

- **Ask for captures once, as a list.** Before any capture, list every screen and state needed (route or component × empty, loading, error, filled, longest real text) × the viewports below. When the user captures by hand, give that list in one message instead of asking screen by screen.
- **Viewport matrix.** Phone portrait (320–414 px wide), phone landscape, desktop, external monitor (1920 px or wider), and each of those with the host's side panels open and closed, so the content area also gets narrow. Phone weighs at least as much as desktop. Mark every cell checked or NOT RUN.
- **Read each capture element by element.** For each region, check text (truncation, wrapping, language), alignment, spacing, clipping, overlap, tap-target size and the state shown. Name the element and its position for every finding. An overall impression is not a review.
- **Surfaces for non-engineers.** No internal codes, IDs, tool names or engineering terms in visible copy; an icon needs a label unless its meaning is universal. Plain, glanceable wording wins over completeness.
- **Design direction.** When asked for a new look or told the result lacks design, show two or three clearly different directions, each with a stated intent, and let the user pick before refining. Removing faults is not a design.
- **Layout needs rendered proof.** Unit tests do not check layout. Confirm layout changes on a current capture from the real target device, or report NOT RUN.
