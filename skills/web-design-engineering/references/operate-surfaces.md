# Operate surfaces: staff tools, dashboards, queues

For screens people work in all day. Source: one full redesign round of a clinic staff workbench (2026-12), where each item below was a correction by the owner or a defect a reviewer found. They are starting points for that kind of surface; the project's own authority and the user's words win.

## Before drawing

- **Inventory every operation first.** List each action and state in the shipped code (including what happens after the main step), then map each to a place in the design. A prototype drawn from memory dropped most of the after-visit work. Mark what is missing, hidden or not yet built.
- **Ask what the users already like.** Keep that property through the redesign. Here it was "everything at a glance".
- **Look up recorded decisions before proposing.** An outside reviewer's suggestion does not reopen a decision the owner already made. Quote the decision, or ask.

## Layout

- Keep what is read on every row visible: time, who, contact, state, warnings. Keep actions used on nearly every row on the row. Put rare or irreversible actions behind one more step, last, and visually apart.
- Open a record in place. A click on a row must not move the user to another page; a control that does leave says where it goes.
- Give items of a different nature a different colour, icon and label. Four alerts in one colour read as one alert. Make the whole block the target, not a small underlined text link inside it.
- Design the phone layout separately. A desktop row squeezed to 375 px is crowded even when nothing overflows: limit the framed controls per row and group the text into lines.
- One colour family on every surface looks flat. Give each extra tint one job and reserve red for overdue and irreversible. Check tint, text and border contrast again after each palette change.

## Choosing with the user

- Make the options clickable in the prototype, on the real screen with realistic long data, and recommend one. Remove the switch and the losing variants once one is picked.
- When a mix is asked for ("A's type, B's cards"), build the mix and show it before refining.
- Delete helper sentences that only restate the control.

## After the click

Screens can all pass while the process fails. For every action write one row: what the person does, what this screen shows, what other systems and people receive, what happens in the real workplace next, and who notices when it fails. Then check:

- a change made by staff reaches the person affected, or appears in a list of people to contact;
- unfinished work does not leave every list after a time limit;
- a mis-click can be corrected, and the correction reaches the other systems;
- a control that looks like it blocks, sends or saves really does so in the shipped code;
- lost race, stale record, expired sign-in and failed sync each have a screen.

Report each as shipped, planned, missing or undecided, with the code location. Say when something is unreasonable instead of explaining why it might be fine.

## Evidence

Drive every control at desktop and phone widths, then measure text against its box at many widths, not only page overflow: text can leave its card while the page does not scroll. A passing script is not a visual judgement; look at each state. A prototype check proves nothing about the shipped product or a real device.
