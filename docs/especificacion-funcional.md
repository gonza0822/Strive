# Strive — Especificación funcional

Fuente de verdad del producto. Si una fase duda de una regla, se consulta acá. No se inventa.

El producto se llama **Strive**. La carpeta del repo es `Strive`.

## 1. Qué es

Una aplicación para convertir un objetivo en un plan ejecutable, seguirlo y decir qué tan encaminado está para llegar en la fecha prevista.

```text
OBJETIVO → PLAN → ETAPAS Y TAREAS → SEGUIMIENTO → SALUD → REPLANIFICAR
```

No es una lista de tareas. La pregunta del producto es: **qué quiero conseguir, qué falta para conseguirlo y qué tan encaminado estoy.**

No es Finza (no hay plata, cuentas ni tarjetas) ni Camino (no es la agenda de día/semana que ya existe).

## 2. Usuario

Una cuenta por persona. Login con email y contraseña, y con Google. Los datos de un usuario no se mezclan con los de otro.

## 3. Objetivo

Qué quiere conseguir. Ejemplos: organizar un cumpleaños, correr 10 km, empezar un negocio. Puede durar una semana o un año.

Campos: nombre, descripción, categoría, prioridad, fecha de inicio, fecha objetivo, estado.

Estados: `BORRADOR`, `ACTIVO`, `PAUSADO`, `COMPLETADO`, `CANCELADO`, `ARCHIVADO`.

Un objetivo tiene **un plan activo**. Más adelante se podrán guardar versiones; en el MVP no.

`progreso` y `salud` se calculan. No se editan a mano en el objetivo, el plan ni la etapa.

## 4. Categoría

Separada del objetivo. Hay categorías del sistema y categorías del usuario.

De sistema: Personal, Profesional, Financiero, Educación, Salud, Proyecto, Negocio, Otros.

## 5. Plan, etapas y tareas

El objetivo dice qué. El plan dice cómo.

- **Etapa:** bloque de trabajo.
- **Tarea:** unidad de ejecución. Vive dentro de una etapa.
- **Subtarea:** la misma entidad tarea, un solo nivel en la interfaz. Si una tarea tiene subtareas, su avance sale de ellas.

Una tarea hoja (sin subtareas) está pendiente o completada. También puede quedar `CANCELADA` o `NO_NECESARIA`: sale del cálculo y no frena el porcentaje.

## 6. Hitos

El hito no es “etapa terminada”. Es un punto de control independiente que se inserta en el camino.

Puede ir después de una etapa, entre dos etapas o en medio de una. No suma progreso. Sí afecta la salud si se vence.

Estados: `PENDIENTE`, `ALCANZADO`, `ATRASADO`, `CANCELADO`.

El orden visible del camino no sale de un `orden` suelto en cada tabla. Sale de **ElementoPlan**: tipo `ETAPA` o `HITO`, más la referencia y el orden.

## 7. Dependencias

En el MVP, solo entre tareas, y de un solo tipo: **cuando termina A, puede empezar B**.

Las etapas no se bloquean entre sí. Su secuencia es el orden del camino. Si una etapa no puede arrancar hasta que termine otra, eso se expresa con una dependencia entre una tarea de la primera y una tarea de la segunda.

Un hito no bloquea tareas en el MVP.

## 8. Progreso

Se calcula de abajo hacia arriba. No se tipea un porcentaje en la etapa ni en el objetivo.

```text
progreso de la tarea padre = suma (peso × avance de cada subtarea) / suma de pesos
progreso de la etapa       = igual, con sus tareas
progreso del plan          = igual, con sus etapas
progreso del objetivo      = progreso del plan
```

Cada tarea hoja tiene un peso. Si nadie carga pesos, todas pesan igual. El usuario puede pisar el peso a mano. La duración estimada puede usarse como peso cuando esté cargada en todas las tareas de la etapa.

Los hitos no entran en el porcentaje. Las métricas tampoco: se muestran aparte.

## 9. Salud

La salud no es el progreso. Compara cómo vas contra cómo deberías ir para llegar en la fecha objetivo.

```text
progreso esperado = días transcurridos / días totales del plan
desvío            = progreso real − progreso esperado
```

Si ya hay avance:

```text
ritmo          = progreso real / días transcurridos
días restantes = (100 − progreso real) / ritmo
fecha estimada = hoy + días restantes
```

| Salud | Cuándo |
| --- | --- |
| Sin datos | No hay fecha objetivo, o no hay tareas |
| Adelantado | 10 puntos o más por encima de lo esperado, y no hay hitos vencidos |
| En buen camino | Desvío entre −10 y +10, sin hitos vencidos |
| En riesgo | Desvío entre −25 y −10, o hay tareas vencidas, o la fecha estimada se pasa un poco |
| Atrasado | Desvío peor que −25, o hay un hito vencido, o la fecha estimada cae después de la fecha objetivo |
| Crítico | Desvío peor que −40, o la fecha estimada se pasa de la objetivo por más del 20% de la duración del plan |

Si el objetivo está pausado, la salud se congela.

Cada evaluación se guarda con los números y un motivo que el usuario pueda leer. Ejemplo: “Vas 42% y a esta fecha deberías ir 55%. Tenés 2 tareas vencidas. Por eso el plan está atrasado.”

Estado y salud conviven. Un objetivo puede estar `ACTIVO` y `ATRASADO`.

## 10. Cerrar un objetivo

Completarlo es una decisión del usuario. La app no lo cierra sola.

Avisa que está **listo para cerrar** cuando:

- todas las tareas requeridas están completadas, canceladas o marcadas como innecesarias
- todos los hitos obligatorios están alcanzados
- si hay métricas marcadas como criterio de éxito, llegaron al valor objetivo

Se puede cerrar igual con cosas abiertas: la app avisa qué falta. Se puede reabrir. Al completar se guarda la fecha.

## 11. Recursos

Algo que hace falta para el plan: dinero, herramienta, persona, software, hardware, conocimiento, documentación, tiempo, espacio u otro.

Estados: `NECESARIO`, `DISPONIBLE`, `PENDIENTE`, `CONSEGUIDO`, `BLOQUEADO`, `NO_NECESARIO`.

Un recurso puede colgar del objetivo, de una etapa o de una tarea.

## 12. Métricas

Miden el resultado, no el trabajo. Ejemplo: distancia, 4 km de 10 km. No reemplazan el porcentaje del plan.

Tipos: numérica, porcentaje, sí/no, cantidad, tiempo, dinero, personalizada.

## 13. Notas e historial

Una nota es información, no una tarea. En el MVP cuelga del objetivo.

El historial registra cambios del plan: objetivo creado, tarea completada o reabierta, fecha modificada, etapa completada, hito alcanzado, plan replanificado, objetivo pausado o reanudado, alcance modificado.

## 14. IA

Queda **después** de que el plan manual sea confiable. La IA no es el modelo de datos. Lee, propone y modifica solo si el usuario acepta.

Flujo: propuesta → el usuario acepta o rechaza → recién ahí cambia el plan.

## 15. Fuera del MVP

- Adjuntos (PDF, imagen, enlace).
- Agente de IA y propuestas.
- Varias versiones de plan.
- Dependencias entre etapas o hitos que bloquean tareas.
- Atlas, Vercel, Electron, Capacitor.

## 16. Principio de datos

Cada fase crea **solo** las colecciones de esa fase. El progreso y la salud viven en servicios (`lib/services/`), no como números editables en la pantalla.
