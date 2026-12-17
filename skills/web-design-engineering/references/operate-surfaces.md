# Operate surfaces: staff tools, dashboards, queues

For screens people work in all day. Source: corrections and review findings recorded during one staff-workbench redesign. They are starting points, not rules; the project's own authority and the user's words win.

## Before drawing

- **Inventory every operation first.** List each action and state in the shipped code (including what happens after the main step), then map each to a place in the design. A prototype drawn from memory drops the follow-up work first. Mark what is missing, hidden or not yet built.
- **Ask what the users already like.** Keep that property through the redesign.
- **Look up recorded decisions before proposing.** An outside reviewer's suggestion does not reopen a decision the product owner already made. Quote the decision, or ask.

## Layout

- Keep what is read on every row visible: time, who, contact, state, warnings. Keep actions used on nearly every row on the row. Put rare or irreversible actions behind one more step, last, and visually apart.
- Prefer opening a record in place, so the list and the user's position stay. When a record needs its own page, keep a shareable URL and working back navigation, and let the control say where it goes.
- Give items of a different nature a different colour, icon and label. Four alerts in one colour read as one alert. Make the whole block the target, not a small underlined text link inside it.
- Design the phone layout separately. A desktop row squeezed to 375 px is crowded even when nothing overflows: limit the bordered buttons per row and group the text into lines.
- If every surface shares one colour family, check that item types and states stay distinguishable. Give each extra tint one job, and keep red for errors, overdue items and irreversible actions. Check contrast again after each palette change.

## Choosing with the user

- Beyond the two or three directions in [acceptance](acceptance.md), settle layout details the same way: make the variants clickable on the real screen with realistic long data and recommend one. Remove the prototype's variant switcher and the losing variants once one is picked.
- When a mix is asked for ("A's type, B's cards"), build the mix and show it before refining.
- Delete helper sentences that only restate the control.

## After the click

Screens can all pass while the process fails. For every action write one row: what the person does, what this screen shows, what other systems and people receive, what happens in the real workplace next, and who notices when it fails. Then check:

- a change made by staff reaches the person affected, or appears in a list of people to contact;
- where lists filter by date, unfinished work does not drop out of every list;
- a mis-click can be corrected, and the correction reaches the other systems;
- a control that looks like it blocks, sends or saves really does so in the shipped code;
- lost race, stale record, expired sign-in and failed sync each have a screen.

Report each as shipped, planned, missing or undecided, with the code location. Say when something is unreasonable instead of explaining why it might be fine.

## Evidence

Use only user-provided captures or separately authorized host tools, and mark the rest NOT RUN, as [acceptance](acceptance.md) says. With such tools, operate every control at desktop and phone widths. Beyond the page-level overflow check there, compare each text with its own box: text can leave its card while the page does not scroll. A passing script is not a visual judgement; look at each state. A prototype check proves nothing about the shipped product or a real device.
