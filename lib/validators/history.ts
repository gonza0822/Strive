export const historyKinds = [
  "OBJETIVO_CREADO",
  "TAREA_COMPLETADA",
  "TAREA_REABIERTA",
  "FECHA_MODIFICADA",
  "ETAPA_COMPLETADA",
  "HITO_ALCANZADO",
  "PLAN_REPLANIFICADO",
  "OBJETIVO_PAUSADO",
  "OBJETIVO_REANUDADO",
  "ALCANCE_SUMADO",
  "ALCANCE_QUITADO",
] as const;

export type HistoryKind = (typeof historyKinds)[number];
