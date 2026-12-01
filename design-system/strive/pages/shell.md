# App shell overrides — Strive

## Layout

- Paper background `#f5f7fb`. Logged-in screens use a **left sidebar** (logo actual, Inicio, Objetivos, cuenta y cerrar sesión), not a top bar.
- The content column has a white top bar: breadcrumb `Mi espacio` and the section, plus “Tu camino, a tu ritmo”.
- **Inicio**, **Objetivos**, **Nuevo objetivo** and **Plan** follow the Figma frames in `Strive` (`eOSUkFTWenqJx47VnRhNst`). The product logo stays the current mark; the Figma brand glyph is not used.
- A “Descargar app” link sits in the sidebar. Below `lg` the top bar keeps only its icon, with that same accessible name, so the logo, Inicio and Objetivos stay on one line. It points at the installer for this device and stays hidden inside the desktop app, or when that installer link is empty.
- Below `lg`, the sidebar becomes a top bar: current logo, Inicio, Objetivos and a labeled logout. Content stacks in one column; primary actions span the width. The sidebar account shows the name and the email.
- Login is a split screen from `lg`: navy story on the left, form on the right. On a phone the navy band is only the current logo. The route animation stays on the wide login and on Inicio. Register uses the same split.
- One `<h1>` per section. Active nav item uses the wash background and cta text.
