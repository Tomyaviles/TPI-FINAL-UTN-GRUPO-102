
export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">

      {/* Mensaje accesible de carga */}
      <div
        role="status"
        aria-live="polite"
        className="rounded-xl border border-ui-border
          bg-ui-surface p-5"
      >
        <div className="flex items-center gap-4">

          <span
            aria-hidden="true"
            className="h-7 w-7 shrink-0 rounded-full
              border-4 border-slate-300
              border-t-ui-primary motion-safe:animate-spin"
          />

          <div>
            <p className="text-lg font-semibold text-ui-text">
              Cargando información
            </p>

            <p className="mt-1 text-base text-ui-text-secondary">
              Estamos preparando la sección solicitada.
            </p>
          </div>
        </div>
      </div>

      {/* Representación visual temporal */}
      <div
        aria-hidden="true"
        className="space-y-5 motion-safe:animate-pulse"
      >
        <div className="h-9 w-2/3 rounded-lg bg-slate-200" />

        <div className="h-5 w-1/2 rounded bg-slate-200" />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="space-y-4 rounded-xl
                border border-slate-200 bg-white p-5"
            >
              <div className="h-4 w-3/4 rounded bg-slate-200" />

              <div className="h-8 w-1/2 rounded bg-slate-300" />

              <div className="h-4 w-full rounded bg-slate-200" />
            </div>
          ))}
        </div>

        <div className="space-y-4 rounded-xl border
          border-slate-200 bg-white p-6">
          {Array.from({ length: 5 }, (_, index) => (
            <div
              key={index}
              className="h-10 rounded-lg bg-slate-100"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
