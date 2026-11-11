# Design System Master File

> When building a page, check `design-system/strive/pages/[page].md` first.

---

**Project:** Strive  
**Identity:** Goal path / progress — **not** Camino (agenda) and **not** Finza (money).

## Color palette (locked)

| Role | Hex | Token |
|------|-----|--------|
| Ink / text | `#0B1220` | `--foreground`, `--ink` |
| Paper bg | `#E8EDF5` | `--background` |
| Panel | `#FFFFFF` | `--surface` |
| Slate UI | `#1E293B` | `--primary` |
| CTA | `#1D4ED8` | `--cta` |
| CTA hover | `#1E40AF` | `--cta-hover` |
| Muted | `#64748B` | `--muted` |
| Line | `#CBD5E1` | `--border` |
| Wash | `#DBEAFE` | `--wash` |
| Signal | `#38BDF8` | `--signal` |

**Forbidden on Strive chrome:** teal `#0D9488`, orange `#F97316`, Finza forest/sand/cream, Camino mint `#F0FDFA`.

(The PNG mark may still contain teal/orange ink; UI chrome must not echo Camino/Finza palettes.)

## Typography

- **Font:** Sora (geometric, distinct from Plus Jakarta).
- Weights: 400 / 500 / 600 / 700.

## Shape language

- Prefer **tight radius** (`rounded-md` / `rounded-lg`), not chubby `rounded-3xl` cards.
- Prefer **wide runway panels** over phone-sized centered cards.
- No full-height dark brand column (that reads as Finza).

## Motion

- Framer Motion: `opacity` + `transform` only.
- Do not animate the logo (LCP).
- Honor `prefers-reduced-motion`.
