# Frontend design principles

These are text-only working principles distilled from the reviewed Taste Skill. They do not fetch assets, run scripts, or install anything.

## Layout and air

- Start with a reset: `box-sizing: border-box`, no default body margin, and a viewport meta with `viewport-fit=cover`.
- Use one spacing scale everywhere: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. Do not introduce one-off numbers.
- Keep one rhythm inside a section: heading to lead about 20px, lead to content about 56px, running text at most 64ch. On phones, reduce these to about 16px and 48px.
- Let each section grow with its content. Keep cards aligned within a row.
- Use a 12-column grid with a consistent gutter. Section and header edges must share the same content column.
- Give the hero a clear offer, supporting fact, and action. Do not trap the offer below the first scroll.
- On a phone, stack text before panels, make cards full-width, and avoid a half-empty row. Keep the page inside the viewport; horizontal scrolling belongs to a deliberately scrollable item row, not the page.
- Use a skip link as the first focusable item. Show it on focus and label it in the page language.
- Set `<html lang>` to the language of the page.

## Typography

- Use one calm scale. The hero headline is the largest line on the page unless the brief calls for a single display moment.
- Body text is 17px at desktop and 16px on phones, with about 1.55 line height. Under 14px only for notes and UI labels. Never go under 13px for visible text.
- Keep supporting paragraphs in a readable secondary ink, but every text role still needs at least 4.5:1 contrast.
- Sentence case for headings and labels. Avoid tracked capitals, small caps, and an eyebrow above every heading.
- Use italic only for quotes, attributions, and contact lines.
- Use curly quotes. Keep a number with its unit. Use a measure of roughly 64 characters.
- Use one type size per role. A single off-scale display word or numeral is enough when the content asks for it.
- Keep text live and legible at 390px. Adjust width and breaks before reducing size.

## Color and surfaces

- Keep the interface mostly neutral; let photographs, products, work, and real logos supply color.
- Use a near-black ink, not pure black, for text, hairlines, borders, glyphs, and marks. Tint hairlines from the ink.
- Use at most one accent unless the brand genuinely has a multi-color system. Reserve the filled accent for the main action; use ink for rules, large type, and repeated figures or icons.
- Check text at 4.5:1 and button/label surfaces at 3:1 on their own ground.
- Panels on dark grounds need a clear step from the ground, not grey-on-grey. Never put a white card on a dark page just to create contrast.
- Use cream only where a visible surface calls for it. Choose dark or light from the use scene, not from a category habit.
- Avoid preset purple, lavender, and neon unless the brand supplies them.
- Keep real logos in their own colors. Do not recolor or redraw a supplied mark.
- Put type over the quiet part of a photograph. Use a localized scrim only where text crosses a bright area; never cover the whole picture with a flat veil.

## Radius, buttons, and controls

- Pick one radius family and use it everywhere: sharp, soft, or round. Nested corners follow the outer radius minus the gap.
- Primary and secondary buttons should share one height and one padding system. Make them at least 44px high for touch.
- Show exactly one filled primary action in a view. Secondary actions use one consistent style. Text links use a text-link style, not a third button shape.
- Label the action and object. Keep secondary words beside the action when they change the decision.
- Use one icon style and one stroke weight. Icons are not decoration for their own sake.
- Keep hover, focus, disabled, loading, error, and success states distinct. Do not rely on color alone.
- Make the main action text-only unless it is an external download or a link with a meaningful mark.

## Navigation and footer

- Keep navigation to one line of links on desktop, about six destinations at most, plus one action.
- Use the same nav form at every scroll depth. Do not add blur, shrink effects, shadows, or floating pills without a clear product reason.
- Make the nav ground match the section beneath it, or give it a predictable solid surface. Never overlay a light bar on a light-ink section.
- On mobile, use a clear menu control with a large touch target and a full-screen sheet when the destination list is long.
- Do not duplicate the same main action on one screen. Hide or demote a twin action until the primary one leaves view.
- A fixed bottom action bar is allowed for booking or checkout. It must not cover labels, links, or the form it submits; hide it while the user is in the form or when it would duplicate an on-screen action.
- Keep the footer practical: name, supplied links, contact, legal line, and credits. Group related links under a heading when there are three or more.

## Cards, lists, and forms

- Do not put a box inside a box. Use open tiles for rooms, people, and models; use rows for menus, prices, and specs. Use rules for tabular data, not as decoration.
- Keep one card height per row. Let cards align without stretching their content unpredictably.
- Keep the main claim outside cards. Cards support scanning; they do not replace the page's argument.
- Forms: keep labels visible, keep constraints beside the field, and show the smallest fix next to the error. Do not assume success. Give a clear confirmation only after the operation completes.
- Use `data-choice`-style grouping only as an implementation detail; the user-facing requirement is that each control's label and result are unambiguous.
- Do not use a slider for a count that belongs in a booking or enquiry form. A count is a select or number field with its label. If the user must choose a number, show the figure in words and let the action open the form with the choice set.

## Motion and interaction

- Every page may move, but quiet pages should still have one intentional moment. Good pages do one big moment fully, not several competing effects.
- Keep reveals small: around 600–900ms, 14–16px of travel, and 60–90ms stagger. Bring the hero in by about 900ms. Never leave content invisible while waiting for scroll.
- Use one easing curve for the page. Use short, consistent timings for controls: hover about 130ms, press about 100ms, menus and tabs about 180ms, sheets about 280ms.
- Give the page one peak scroll moment at most. A pinned or sticky scene must hold one step per screen, keep reading order, and release normally around it.
- Show the finished state without script and under reduced motion. A reduced-motion layout must not hide text or wait for animation.
- Start interactions with a working example. Keep controls beside their results.
- Preview visual choices on the actual affected element. Restore choices, focus, and scroll position on close.
- Carry a subject between sections when it helps comprehension; do not add motion that decorates without changing the subject.
- Pause loops when off screen. Provide a visible in-frame pause control for loops over five seconds. Show an informative still under reduced motion.
- Keep native scroll, keyboard operation, and touch. A custom interaction may enhance; it must not replace a native action.
- Do not use a slider as a toy beside a story. Use the form control named for the user's task.

## Photographs and image direction

- One picture should carry a section: fill the section edge to edge or at least 60% of it when photography is the point. A small photo box beside text is a thumbnail, not a hero.
- Name the subject in three words, then choose a crop that places it on a third and keeps it uncut. Never leave the default center crop.
- Put text in the quiet area of the image: sky, wall, dark slope, empty table. Break lines before the subject.
- Match the crop to each breakpoint. A sentence that sits on the left slope on desktop may belong in the sky on phone.
- Grade a set of photographs into one light and one white balance before composing. Give the odd one out the smallest frame or drop it.
- Use three to six photographs at three sizes, about four/two/one in area, on one grid with one gutter.
- Next to the whole, show a detail 3–4 times closer: a joint, a handle, a crust. Use overlap deliberately and mark it for the implementation.
- Put a photograph beside the fact it proves. If the picture could be swapped without changing the text, it proves nothing.
- Show people in one frame, one scale, one ground, and one grade. Do not use library people as the client's team; use hands or work details as stand-ins.
- Use original, licensed, or user-supplied assets. Never invent a person, customer, credit, or outcome.

## Data pictures and product views

- **Direct labels.** Name each series at its end with its value. Delete the legend when direct labels work.
- **One emphasized series.** The series the sentence is about gets the accent and a fading fill. Other series stay under 2px in grey.
- **Annotate the point.** Put a short note and leader on the one or two points that carry the finding. Set the finding as a headline figure above the chart.
- A chart should read at a glance: one series in one hue where possible, about six labels, no minor ticks, and one headline number above it.
- **Product views.** Show a whole working screen, not one pane: navigation, toolbar, main pane, detail pane, five to eight rows of realistic data, and one selected state.
- Keep about 45 words on a phone screen and about 110 in an app window. Use labels, names, numbers, and dates; one sentence at most.
- Use 3–4 sizes in the interface's sans, two weights, and tabular figures. Never use a playful or display face inside a product UI.
- Use one accent or none. One selected row, one pending chip, one disabled button, one job per screen.
- Use nested radii, one hairline weight, and one shadow direction. A product window should fill 85–100% of its container and may be cut by the section's lower edge.
- Use realistic detail: odd cents, times with minutes, ids, an ellipsis, status dots, keyboard hints. Do not fabricate proof.

## Accessibility and responsive checks

- Keyboard order follows reading order. Focus is visible and returns to the trigger after a dialog closes.
- Dialogs and sheets trap focus while open and close with Escape. A menu does not cover another open menu.
- Touch targets are at least 44px. Controls do not depend on hover to be discoverable.
- Text alternatives describe the image's job. Decorative images use empty alt.
- Check at 1440, 1024, 768, and 390px. Check 200% zoom where possible.
- Check prefers-reduced-motion. Replace motion with the finished state.
- Check loading, disabled, error, empty, and overlong-content states.
- Check contrast at every text role and over every image crop.
- Check that no text is clipped, overlapped, or hidden behind a fixed bar.
- Check that the page still renders without script. Do not hide content by default.
- Do not submit forms or follow external links during a visual check. Use dummy data and local paths.

## Content and copy

- Read the hero in three seconds. Name the subject. Add one fact the picture cannot tell you. Use at most one readable paragraph.
- Let one example carry the idea. Give the next action a clear name. Put prices with terms where people choose.
- Keep required facts, credits, and disclosures visible. Keep labels beside controls in a working tool.
- Use plain language and familiar verbs. Button labels are 2–4 words: action plus object. Read each label alone; "Send" must send.
- Say what changed. Give the smallest fix for errors. Name the affected items when retrying. Say when the cause or result is unknown.
- Label samples, proposals, and stand-ins. Preserve who, when, where, price terms, and what happens next.
- Check dates, counts, and totals. When counts and rates move apart, check the denominator and round once from raw counts.
- Never invent claims, outcomes, timings, requirements, urgency, commands, or proof, unless the user explicitly asks for illustrative copy and it is labeled as a sample.
