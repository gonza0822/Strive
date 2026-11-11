# Strive

Convertí un objetivo en un plan, seguí el camino y mirá si vas a llegar a tiempo.

El trabajo es por fases. Dónde estamos: `docs/fase-actual.md`.

## Cómo correrla

1. Copiá `.env.example` a `.env.local`.
2. Completá `MONGODB_URI`, `AUTH_SECRET` y `AUTH_URL`.
3. (Opcional) `AUTH_GOOGLE_ID` y `AUTH_GOOGLE_SECRET` para login con Google.
4. `npm run dev` y abrí [http://localhost:3000](http://localhost:3000).

Sin sesión te manda a `/login`. Con sesión ves el inicio y podés cerrar sesión.
