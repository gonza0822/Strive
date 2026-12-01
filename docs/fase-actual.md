# Fase actual

**Siguiente a hacer:** App del celular (Capacitor). Primero Android. iOS cuando haya una Mac. Solo si lo pedís.

**Publicada:** https://strive-kohl.vercel.app — código en https://github.com/gonza0822/Strive (privado). El agente ya está en el sitio.

**Estado:** a la espera  
**Último cierre:** App de escritorio (Electron, confirmado)

## Hechas

- Spec funcional (`docs/especificacion-funcional.md`)
- Plan de acción y rules/skills del stack
- 0 Proyecto encendido (Next.js + Mongoose + Atlas base `strive`; pantalla “Listo para empezar”)
- 1 Entrar y salir (registro y login email + password, Google, logout, middleware; confirmado en desktop y celular)
- 2 Cascarón (menú superior Inicio y Objetivos, perfil con cerrar sesión, pantallas vacías)
- 3 Categorías de sistema (Personal, Profesional, Financiero, Educación, Salud, Proyecto, Negocio, Otros)
- 4 Objetivo (crear, editar, listar y archivar; sin porcentaje)
- 5 Plan, etapas y tareas (porcentaje parejo; confirmado)
- 6 Subtareas y peso (un nivel, peso en la hoja, el padre sale de las hijas; confirmado)
- 7 Hitos y orden del camino (etapa, hito, etapa; el hito no mueve el porcentaje; confirmado)
- 8 Dependencias (una tarea espera a otra; con la primera pendiente, la segunda no se marca hecha; confirmado)
- 9 Salud (compara el porcentaje con la fecha y explica el desvío; pausar lo congela; confirmado)
- 10 Cerrar el objetivo (aviso si está listo, se cierra a mano, se puede reabrir; un cierre parcial dice cerrado; confirmado)
- 11 Inicio (objetivos activos con progreso, salud y días; el próximo paso, lo vencido y los hitos que vienen; confirmado)
- 12 Recursos (lo que hace falta, con tipo y estado, colgado del objetivo, la etapa o la tarea; no es una tarea; confirmado)
- 13 Métricas (resultado con valor actual y valor objetivo; si cuenta para cerrar, hay que llegar; no mueve el porcentaje; confirmado)
- 14 Notas (texto en el objetivo; no es una tarea y no entra al progreso; confirmado)
- 15 Historial (cambios del plan en un botón que abre el listado con búsqueda; no mueven el porcentaje; confirmado)
- 16 Cierre del MVP (cuenta y salir, archivar con confirmación, cancelar y retomar; pasada real de crear, armar, tachar, ver la salud y cerrar; confirmado)
- 17 Agente de IA (chat al costado: propone etapas, tareas, hitos, recursos y resultados, y el plan cambia solo si los aceptás; confirmado)
- Escritorio (Electron: la ventana abre el sitio publicado y el instalador se descarga desde el menú; confirmado)

## Cómo actualizar

Al cerrar una fase (código listo **y** el usuario dijo ok / la usó):

1. Mover el número a **Hechas**.
2. Poner **Siguiente a hacer** = N+1.
3. Tildar el mismo ítem en el checklist de `docs/plan-accion.md`.
4. No marcar hecha una fase solo porque el agente escribió código.
