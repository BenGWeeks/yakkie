// One in-memory summary per engine. Never keep clip objects, text or paths.
export function speechStats() {
  let rows = {},
    generation = 0;
  const listeners = new Set();
  function notify() {
    listeners.forEach((fn) => fn());
  }
  return {
    snapshot: () => rows,
    subscribe(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    clear() {
      generation++;
      rows = {};
      notify();
    },
    session() {
      const started = generation;
      const seen = new Set();
      return (
        engine,
        {
          waiting = 0,
          elapsed = 0,
          count = 0,
          duration = 0,
          missed = 0,
          delay = 0,
        } = {},
      ) => {
        if (
          started !== generation ||
          !["Gateway", "Tiny", "Base", "Small"].includes(engine)
        )
          return;
        const previous = seen.has(engine) ? rows[engine] : null;
        seen.add(engine);
        rows = {
          ...rows,
          [engine]: {
            updated: Date.now(),
            peak: Math.max(previous?.peak ?? 0, waiting),
            count: (previous?.count ?? 0) + count,
            duration: (previous?.duration ?? 0) + duration,
            elapsed: (previous?.elapsed ?? 0) + elapsed,
            missed: (previous?.missed ?? 0) + missed,
            delay: (previous?.delay ?? 0) + delay,
          },
        };
        notify();
      };
    },
  };
}
export const stats = speechStats();
export function summary(engine, row, ui) {
  const labels = [
    ["clips", "mean delay", "peak queue", "missed", "processing / audio"],
    [
      "részlet",
      "átlagos késés",
      "max. várakozó hang",
      "kimaradt",
      "feldolgozás / hang",
    ],
    ["clips", "demora media", "cola máxima", "perdidos", "proceso / audio"],
    [
      "extraits",
      "délai moyen",
      "file maximale",
      "manqués",
      "traitement / audio",
    ],
  ][ui];
  const seconds = (ms) => (ms / 1000).toFixed(1) + " s";
  return [
    engine +
      " · " +
      row.count +
      " " +
      labels[0] +
      " · " +
      new Date(row.updated).toISOString(),
    labels[1] +
      " " +
      (row.count ? seconds(row.delay / row.count) : "—") +
      " · " +
      labels[2] +
      " " +
      seconds(row.peak),
    labels[3] +
      " " +
      row.missed +
      " · " +
      labels[4] +
      " " +
      (row.duration ? (row.elapsed / row.duration).toFixed(2) + "×" : "—"),
  ].join("\n");
}
