# DESIGN.md: approved design decisions for Umbles

Every decision here is Akshar's. Read this before changing how anything looks, and add to it when he approves or rejects something. Do not bring back anything under "Rejected".

## Type
- 21 Dec 2026, about 02:00 IST: Akshar switched to the fonts of his Red Ledger editorial site ("copy the fonts from editorial site", then "Yes, switch fonts").
- **Inter** (variable) for headlines and text. Headlines in capitals, weight 500, letter spacing -0.035em.
- One word or phrase per headline in **Instrument Serif italic** (an `<em>` in the h1), lower case.
- **Geist Mono** for small labels, units and photo credits only.
- The wordmark keeps **Geist Serif**.

## Colour (palette 2)
| Token | Hex | Use |
|---|---|---|
| `--bg` | `#071a24` | page |
| `--bg-raised` | `#0e2a38` | panels |
| `--rule` | `#1c3a48` | 1px lines |
| `--ink` | `#eef5f8` | text |
| `--ink-dim` | `#a3c2d0` | secondary text |
| `--ice` | `#91c9df` | the action colour: main buttons and links |
| `--blue` | `#1683b0` | quiet accents, bars |
| `--copper` | `#c57e4d` | the logo full stop and one emphasis per screen |
| `--signal` | `#e8894f` | "slower" verdicts only |
| `--taupe` | `#726d63` | muted detail |

- The solid `--ice` fill is for things you can tap. Static badges, tags and borders do not use it as a fill.
- Flat surfaces. No gradient text, no mixed-colour gradients.

## Shape
- Panels and cards: 20px radius. Buttons, tiles and inputs: 14px.
- Lines are 1px. No thick coloured side bars.
- Glass (blur) is allowed on panels, the top bar and the tab bar only. Never on photos.

## Layout
- Two faces: the **website** (story, record, method) carries the information; the **app** (test, frostbite, car, crew) shows only what is needed to act.
- As little text as the honesty lines allow. Icons from Lucide and Tabler, one stroke weight.
- Photos run edge to edge, fade into the page, with the credit under them in small mono.
- Not every piece of text gets a card.

## Motion
- Transform and opacity only. Everything has a `prefers-reduced-motion` path that leaves a still, complete page.
- Approved: condensation on cold glass (website title, app start), the thin ice ring, the 1-to-9 trail, score-driven frost on the result, press feedback (90 ms in, 200 ms out), the page cross-fade.
- Motion never delays a tap or the test's timing.

## Logo
- Wordmark "Umbles." with a frosted U and a copper full stop (his option 5).

## Rejected (do not bring back)
- Fira fonts; Roboto, Arial or any other default sans. (Inter with Instrument Serif was rejected earlier, then approved on 21 Dec, see Type.)
- Palette 1 and anything purple, indigo or orchid.
- The aura, glowing blobs, the breathing button halo, glow on big numbers, the tab glow.
- "Too much glimmer mixing colours"; gradient headlines.
- The dial ring with four lines behind the headline.
- The stick frost ferns; the pale white corner haze ("glare").
- Glass or drop shadows on photos (they read as blocks).
- 3px coloured left borders on rows.
- Walls of text; pages that are not connected to each other.
- Emoji as icons or bullets.
- Invented numbers, placeholder metrics, testimonials or any fake social proof. Every figure comes from the data files with its source.

## How to change the design
- One screen or one component at a time. No "make it look better" passes.
- Work from a real reference Akshar has named (his Red Ledger story page, the sites he sends). Reference only: no copied code, text or images.
- Screenshot at 375 px and 1280 px before calling it done.
