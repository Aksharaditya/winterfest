# Icons

57 stroke icons, 24 x 24 viewBox, `stroke="currentColor"`, `fill="none"`, stroke width 2, round caps and joins. No fixed colours, no scripts, every file under 1 KB.

## Sources

| Set | Files | Version | Licence | Source |
|---|---|---|---|---|
| Lucide | 56 (all except `github.svg`) | release 1.94.0, commit `4efd7845f98665cbc764c055fa90f3ac526ffc90` (17 Dec 2026) | ISC (some icons MIT via Feather, see `LICENSE.txt`) | https://github.com/lucide-icons/lucide , raw files from `https://raw.githubusercontent.com/lucide-icons/lucide/1.94.0/icons/<name>.svg` |
| Tabler Icons | 1 (`github.svg`) | release v3.60.0, commit `d45640b82d454fe62261db361d7a5cb9caf57576` (18 Dec 2026) | MIT, see `LICENSE-tabler.txt` | `https://raw.githubusercontent.com/tabler/tabler-icons/v3.60.0/icons/outline/brand-github.svg` |

Lucide no longer ships brand logos, so `github.svg` comes from Tabler. Tabler's outline icons use the same grid, stroke width and caps as Lucide, so it sits in the set without looking different. The only change made to any file: the leading metadata comment (`<!-- tags ... -->`) was removed from `github.svg` so the file starts with `<svg`.

Downloaded on 21 Dec 2026.

## Files

Name in this folder, then the Lucide name where it differs.

| File | Concept | Source name |
|---|---|---|
| activity.svg | activity / pulse line | |
| alarm-clock.svg | alarm | |
| arrow-down.svg | arrow down | |
| arrow-right.svg | arrow right | |
| battery-low.svg | phone battery running low (car page) | |
| book-open.svg | method / read more | |
| brain.svg | brain | |
| car.svg | car (side) | |
| car-front.svg | car (front) | |
| chart-bar.svg | horizontal bars | |
| chart-column.svg | column chart | |
| check.svg | check | |
| chevron-right.svg | chevron right | |
| clock.svg | clock | |
| cloud-snow.svg | snowfall | |
| download.svg | download | |
| droplets.svg | droplets / wet | |
| external-link.svg | external link | |
| eye.svg | eye / look | |
| flame.svg | flame / heat | |
| footprints.svg | footprints / walking out | |
| fuel.svg | fuel | |
| github.svg | GitHub | Tabler `brand-github` |
| hand.svg | hand | |
| hand-heart.svg | care / crew | |
| heart-pulse.svg | heart pulse | |
| hourglass.svg | time passing | |
| house.svg | home | (`home` was renamed `house` in Lucide) |
| info.svg | info | |
| list.svg | list | |
| map.svg | map | |
| map-pin.svg | map pin | |
| minus.svg | minus | |
| moon.svg | moon / night | |
| mountain-snow.svg | snowy mountain | |
| phone.svg | phone call | |
| phone-off.svg | phone off / no call | |
| plus.svg | plus | |
| pointer.svg | pointer / tap | |
| shield.svg | shield | |
| shield-alert.svg | shield with alert | `shield-exclamation-point` |
| siren.svg | siren | |
| smartphone.svg | smartphone (the phone test) | |
| snowflake.svg | snowflake | |
| sun.svg | sun / day | |
| thermometer.svg | thermometer | |
| thermometer-snowflake.svg | cold thermometer | |
| timer.svg | timer | |
| tree-pine.svg | tree | |
| trees.svg | trees | |
| triangle-alert.svg | warning triangle | `triangle-exclamation-point` (formerly `triangle-alert` / `alert-triangle`) |
| user.svg | one person | |
| users.svg | people / crew | |
| wifi-off.svg | no signal | |
| wind.svg | wind | |
| x.svg | close | |
| zap.svg | zap / power | |

## How to use them so the colour follows the text

`currentColor` only works when the SVG is inline in the page or used as a CSS mask. An `<img src="icons/snowflake.svg">` draws black strokes, because an external image does not inherit the page's colour.

Inline (best: colour, stroke width and animation all controllable):

```html
<svg class="icon" aria-hidden="true" ...paste the file's contents...></svg>
```

CSS mask (one rule per icon, no markup pasting). Set `mask-image` on each class directly; a `url()` passed through a custom property can resolve against a different base in different browsers.

```css
/* in site/css/*.css, so paths are relative to site/css/ */
.icon { width: 1.25em; height: 1.25em; display: inline-block;
        background: currentColor; vertical-align: -0.2em;
        -webkit-mask: center / contain no-repeat;
                mask: center / contain no-repeat; }
.i-snowflake { -webkit-mask-image: url(../img/icons/snowflake.svg);
                       mask-image: url(../img/icons/snowflake.svg); }
```

If `site/sw.js` keeps a precache list, add the icons that pages use so they work offline.

Icons next to a text label should carry `aria-hidden="true"`. An icon that is the only content of a button needs an `aria-label` on the button.
