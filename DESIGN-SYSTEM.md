# Cycle Design System — Tony Facebook Tool

> Source: DESIGN 6.md (Cycle — Ink-stained porcelain, light theme)
> Tokens implemented in `app/globals.css` via `@theme inline`

## Colors

| Role | Token | Value |
|------|-------|-------|
| Background (page) | `--color-warm-canvas` | `#f7f7f7` |
| Card surface | `--color-paper-white` | `#ffffff` |
| Text primary | `--color-ink-black` | `#171618` |
| Text secondary | `--color-iron` | `#727578` |
| Border / divider | `--color-mist-gray` | `#efefef` |
| Accent (Đại ca choice) | `--color-deep-navy` | `#0f1c41` |
| CTA fill | `--color-pure-black` | `#000000` |

Jewel accents per feature: Violet `#38296c`/`#f5f0ff`, Teal `#004d60`/`#defafe`, Amber `#6c4800`/`#fff6e1`.

## Typography

- **Inter 400/500/600** — all UI, body 15px/1.62, nav 13px/500, button 14px/500
- **Plus Jakarta Sans 700/800** (substitute Eudoxus Sans) — headings ≥32px, display 58px/800 tracking -0.035em
- Scale: caption 12, body 15, subheading 21, heading-sm 27, heading 32, heading-lg 48, display 58

## Spacing / Radii / Shadows

- Page max 1200px, section gap 80px, card padding 24px
- Radii: cards 20px, buttons 8px, badges/images 100px/12px, inputs 20px
- Shadows: `md` `rgba(239,239,239,0.55) 0 2px 15px`, `subtle-2/3` layered

## Components

- **Primary CTA:** #000 fill, white text 14px Inter 500, 8px radius, 22/10 padding, subtle shadow
- **Ghost:** transparent, #171618 1px border, same padding
- **Nav:** transparent on warm canvas, logo dot+wordmark, Inter 14/500 links
- **Hero:** white canvas, 58px Eudoxus 800 #171618, 21px Inter subtitle #727578, button pair
- **Card:** white 20px/24px on warm canvas, layered shadow; tinted washes per category

## Do / Don't

- Do: #000 chỉ cho 1 CTA/view, tinted wash pair per accent, Eudoxus ≥32px only, 20/8/100 radii
- Don't: không dùng #000 cho text, không gradient, không neon, không Inter >27px

## Product notes (not MVP)

Full product polish: a11y focus ring, keyboard nav, Vercel deploy, PayOS billing modal (Deep Navy badge), FREE quota gate 30/th.
