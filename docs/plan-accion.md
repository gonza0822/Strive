# Strive — Plan de acción

**Dónde estamos ahora:** `docs/fase-actual.md` (eso lee un chat nuevo; no adivinar).

**Cómo se trabaja:** una fase por vez. Cada fase termina cuando la usás en el browser y decís “ok, siguiente”. No se arranca la fase N+1 en el mismo mensaje salvo que lo pidas.

**Fuente de verdad del producto:** `docs/especificacion-funcional.md`. Si hay duda de regla, se consulta ahí; no se inventa.

**Regla de datos:** se crea **solo** el modelo Mongoose de esa fase. Nada de schema MVP de una.

**Fuera de este plan (más adelante):** Atlas, Vercel, Electron, Capacitor, agente de IA, adjuntos.

---

## Ya está (no repetir)

- Spec funcional aprobada (progreso calculado, salud distinta del progreso, hitos independientes, cierre manual).
- Rules y skills del stack (Next.js, MongoDB, Mongoose, Auth.js), adaptadas. Sin reglas de plata de Finza ni de la agenda de Camino.
- Fase 0: Next.js corriendo, Mongoose + Atlas (`strive`), home confirma conexión.
- Fase 1: registro y login (email + password y Google), logout y middleware. Confirmado en desktop y celular.
- Fase 2: menú superior (Inicio, Objetivos, perfil con cerrar sesión) y pantallas vacías.
- Fase 3: categorías de sistema listas para clasificar un objetivo.
- Fase 4: crear, editar, listar y archivar un objetivo (nombre, categoría, prioridad, fechas, estado). Sin plan ni porcentaje.
- Lista de objetivos: búsqueda por nombre y filtros por estado, categoría y fecha objetivo.

---

## Cómo se cierra cada fase

1. Modelo (si hay colecciones nuevas) + service + UI mínima.
2. Probar el flujo en el browser (no solo “se ve”).
3. Listar en el chat: qué se puede hacer ahora y qué **no**.
4. **No** marcar la fase hecha hasta que el usuario confirme.
5. Al confirmar: actualizar `docs/fase-actual.md` y tildar el checklist de abajo.
6. Parar.

---

## Fase 0 — Encender el proyecto

**Para qué:** tener la app vacía corriendo, con Mongo conectado, sin producto todavía.

| Incluye | No incluye |
| --- | --- |
| Next.js (App Router), TypeScript, Tailwind | Login |
| Carpetas del stack (`app/`, `lib/db`, `lib/services`, `features/`) | Objetivos |
| Mongoose singleton + `.env.example` | Pantallas de producto |
| Página que diga si la base respondió | |

**Colecciones:** ninguna de producto.

**Listo cuando:** `npm run dev` abre en el browser y se ve que Mongo conecta (o un error claro si falta `MONGODB_URI`).

---

## Fase 1 — Entrar y salir

**Para qué:** un usuario real y rutas que después puedan protegerse.

| Incluye | No incluye |
| --- | --- |
| Registro y login email + password | Objetivos |
| Google si hay `AUTH_GOOGLE_*` | Onboarding de planes |
| Logout, middleware en el área logueada | |

**Colecciones:** las de Auth.js (`users`, `accounts`, `sessions`, `verification_tokens`).

**Listo cuando:** te registrás, recargás y seguís logueado; logout te saca.

---

## Fase 2 — Cascarón

**Para qué:** navegar la app con pantallas vacías.

| Incluye | No incluye |
| --- | --- |
| Layout: Inicio y Objetivos | Datos reales |
| Textos en `lib/content/` | Gráficos, salud, IA |

**Colecciones:** ninguna.

**Listo cuando:** logueado ves el menú y cada ruta abre un placeholder.

---

## Fase 3 — Categorías

**Para qué:** el objetivo no nace sin categoría.

| Incluye | No incluye |
| --- | --- |
| Categorías de sistema (seed) | Edición avanzada |
| Listado usable al crear un objetivo | |

**Colecciones nuevas:** `categories`.

**Listo cuando:** se pueden listar Personal, Profesional, Educación, Salud, Proyecto, Negocio y el resto del sistema.

---

## Fase 4 — Objetivo

**Para qué:** la entidad principal, todavía sin plan.

| Incluye | No incluye |
| --- | --- |
| Crear, editar, listar, archivar | Etapas, tareas, progreso |
| Nombre, descripción, categoría, prioridad, fechas, estado | Salud |

**Colecciones nuevas:** `objectives`.

**Listo cuando:** creás “Organizar mi cumpleaños” con fecha y lo ves en la lista. No hay porcentaje.

---

## Fase 5 — Plan, etapas y tareas

**Para qué:** el camino mínimo. Acá nace el progreso.

| Incluye | No incluye |
| --- | --- |
| Un plan por objetivo | Subtareas |
| Etapas y tareas en orden | Hitos, dependencias, salud |
| Marcar tarea hecha / pendiente | Pesos distintos |
| Progreso calculado (todas las tareas pesan igual) | |

**Colecciones nuevas:** `plans`, `stages`, `tasks`.

**Listo cuando:** completás una de dos tareas y el objetivo pasa a 50%. No se puede tipear el porcentaje.

---

## Fase 6 — Subtareas y peso

**Para qué:** que “desarrollar la app” no pese lo mismo que “comprar globos”, salvo que quieras.

| Incluye | No incluye |
| --- | --- |
| Un nivel de subtareas | Varios niveles en la UI |
| Peso manual por tarea hoja | Hitos |
| Si hay hijas, el avance del padre se calcula | |

**Colecciones:** `tasks` (padre). Ninguna entidad nueva.

**Listo cuando:** una tarea con peso 75 y otra con peso 25 no avanzan el objetivo por partes iguales.

---

## Fase 7 — Hitos y orden del camino

**Para qué:** marcar puntos importantes sin convertirlos en etapas.

| Incluye | No incluye |
| --- | --- |
| Crear hito y ubicarlo entre etapas | Que el hito sume progreso |
| Vista del camino: etapa, hito, etapa | Dependencias |

**Colecciones nuevas:** `milestones`, `plan_items`.

**Listo cuando:** el camino muestra etapa, hito, etapa, y completar el hito no mueve el porcentaje.

---

## Fase 8 — Dependencias

**Para qué:** no tachar lo que todavía no puede empezar.

| Incluye | No incluye |
| --- | --- |
| Dependencia tarea → tarea (termina A, puede empezar B) | Dependencias entre etapas |
| Bloqueo visible al intentar completar | Hitos que bloquean |

**Colecciones nuevas:** `task_dependencies`.

**Listo cuando:** con A pendiente, B no se puede completar.

---

## Fase 9 — Salud

**Para qué:** el diferencial. Ir al 70% puede ser crítico si la fecha ya no da.

| Incluye | No incluye |
| --- | --- |
| Cálculo de la spec §9 | IA que replanifique |
| Evaluación guardada, con motivo legible | |
| Pausar congela la salud | |

**Colecciones nuevas:** `plan_evaluations`.

**Listo cuando:** un objetivo al 42% con fecha exigente se ve atrasado, y el texto explica el desvío. El porcentaje no cambia de nombre ni de número.

---

## Fase 10 — Cerrar el objetivo

**Para qué:** el objetivo se completa cuando vos lo decís, con un aviso si ya está listo.

| Incluye | No incluye |
| --- | --- |
| Aviso “listo para cerrar” | Cierre automático |
| Completar a mano aunque falte algo, con aviso | |
| Reabrir | |

**Colecciones:** ninguna nueva.

**Listo cuando:** con todo tildado la app sugiere cerrar y no lo cierra sola. Si falta una tarea, igual podés cerrarlo y te lo dice.

---

## Fase 11 — Inicio

**Para qué:** ver los objetivos activos, no una lista muda.

| Incluye | No incluye |
| --- | --- |
| Tarjeta por objetivo: progreso, salud, días | Gráficos pesados |
| Tareas de hoy, vencidas, próximos hitos | |

**Colecciones:** ninguna.

**Listo cuando:** el inicio muestra al menos un objetivo con su salud y no solo el nombre.

---

## Fase 12 — Recursos

**Para qué:** anotar qué hace falta, sin convertirlo en tarea.

| Incluye | No incluye |
| --- | --- |
| Alta de recurso y estado | Presupuesto de plata (eso es Finza) |
| Colgarlo del objetivo, la etapa o la tarea | |

**Colecciones nuevas:** `resources`, `resource_assignments`.

**Listo cuando:** “Notebook” figura en el objetivo y “Dominio” en una tarea, y ninguno aparece como tarea.

---

## Fase 13 — Métricas

**Para qué:** medir el resultado aparte del trabajo.

| Incluye | No incluye |
| --- | --- |
| Métrica con valor actual y valor objetivo | Mezclarla con el % del plan |
| Marcar si es criterio de éxito para el cierre | |

**Colecciones nuevas:** `metrics`.

**Listo cuando:** “4 km de 10” se ve en el objetivo y el porcentaje de tareas no se mueve por eso.

---

## Fase 14 — Notas

**Para qué:** guardar información que no es una tarea.

| Incluye | No incluye |
| --- | --- |
| Nota en el objetivo | Notas en cada tarea (después) |

**Colecciones nuevas:** `notes`.

**Listo cuando:** una nota queda en el objetivo y no entra al progreso.

---

## Fase 15 — Historial

**Para qué:** ver cómo cambió el plan.

| Incluye | No incluye |
| --- | --- |
| Eventos de la spec §13 | Auditoría técnica de cada campo |

**Colecciones nuevas:** `history_events`.

**Listo cuando:** completar una tarea deja un evento que se puede leer en el objetivo.

---

## Fase 16 — Cierre del MVP

**Para qué:** poder usarlo en serio, sin IA ni stores.

| Incluye | No incluye |
| --- | --- |
| Perfil, cerrar sesión, estados vacíos | Atlas / Vercel |
| Archivar y cancelar pulidos | Electron / Capacitor / IA |

**Listo cuando:** podés crear un objetivo, armar el camino, tachar tareas, ver la salud y cerrarlo, en una pasada real.

---

## Fase 17 — Agente de IA

**Para qué:** proponer el camino y cambiar el plan solo si lo aceptás.

| Incluye | No incluye |
| --- | --- |
| Chat al costado: responde solo sobre este plan y Strive, y propone etapas, tareas, hitos, recursos y resultados; la etapa dice si va al final o antes de otra; aceptar o rechazar | Borrar, tachar o reordenar lo que ya está; temas ajenos al plan |
| La propuesta no se guarda hasta aceptarla | Electron / Capacitor / adjuntos |

**Listo cuando:** pedís un camino, lo ves antes de guardarlo, y al aceptarlo aparecen las etapas en el plan. Si lo rechazás, el plan queda igual.

---

## Después del MVP (no mezclar ahora)

| Cuando | Qué |
| --- | --- |
| El plan manual sea confiable | Agente de IA: propone, vos aceptás o rechazás |
| Quieras publicar | MongoDB Atlas + Vercel |
| Quieras la app instalada | Electron, después Capacitor (Android; iOS necesita Mac) |
| Haga falta evidencia | Adjuntos |

---

## Orden compacto (checklist)

Estado vivo: `docs/fase-actual.md`.

- [x] 0 Proyecto encendido (Next + Mongoose)
- [x] 1 Login / registro / logout
- [x] 2 Cascarón
- [x] 3 Categorías
- [x] 4 Objetivo
- [x] 5 Plan, etapas y tareas
- [x] 6 Subtareas y peso
- [x] 7 Hitos y camino
- [x] 8 Dependencias
- [x] 9 Salud
- [x] 10 Cerrar objetivo
- [x] 11 Inicio
- [x] 12 Recursos
- [x] 13 Métricas
- [x] 14 Notas
- [x] 15 Historial
- [x] 16 Cierre del MVP
- [x] 17 Agente de IA
