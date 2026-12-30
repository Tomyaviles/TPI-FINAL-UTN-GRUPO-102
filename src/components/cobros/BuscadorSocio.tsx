
import type { SocioCobro } from "./tipos";

interface BuscadorSocioProps {
  busqueda: string;
  setBusqueda: (query: string) => void;
  buscarSocios: (query: string) => void;
  sociosEncontrados: SocioCobro[];
  seleccionarSocio: (socio: SocioCobro) => void;
}

export default function BuscadorSocio({
  busqueda,
  buscarSocios,
  sociosEncontrados,
  seleccionarSocio,
}: BuscadorSocioProps) {
  return (
    <div className="space-y-3">
      <label
        htmlFor="buscar-socio"
        className="block text-base font-semibold text-ui-text"
      >
        Buscar socio
      </label>

      <p
        id="ayuda-buscar-socio"
        className="text-sm text-ui-text-secondary"
      >
        Ingresá al menos dos caracteres del nombre,
        apellido o DNI.
      </p>

      <input
        id="buscar-socio"
        type="search"
        value={busqueda}
        onChange={(e) => buscarSocios(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
          }
        }}
        placeholder="Ej. Pérez o número de DNI"
        autoComplete="off"
        aria-describedby="ayuda-buscar-socio"
        className="min-h-12 w-full rounded-lg border
          border-ui-border bg-ui-surface px-4 py-3
          text-base text-ui-text"
      />

      <p
        role="status"
        aria-live="polite"
        className="text-sm text-ui-text-secondary"
      >
        {sociosEncontrados.length > 0
          ? `${sociosEncontrados.length} resultados disponibles.`
          : ""}
      </p>

      {sociosEncontrados.length > 0 && (
        <section
          aria-labelledby="titulo-resultados-socios"
          className="overflow-hidden rounded-xl
            border border-ui-border bg-ui-surface"
        >
          <h3
            id="titulo-resultados-socios"
            className="border-b border-slate-200
              bg-slate-100 px-4 py-3 font-semibold
              text-ui-text"
          >
            Resultados de búsqueda
          </h3>

          <ul className="divide-y divide-slate-200">
            {sociosEncontrados.map((socio) => (
              <li key={socio.id} className="p-2">
                <button
                  type="button"
                  onClick={() => seleccionarSocio(socio)}
                  className="min-h-12 w-full rounded-lg
                    px-4 py-3 text-left
                    hover:bg-blue-50"
                >
                  <span
                    className="block text-base
                      font-semibold text-ui-text"
                  >
                    {socio.nombre} {socio.apellido}
                  </span>

                  <span
                    className="mt-1 block text-sm
                      text-ui-text-secondary"
                  >
                    DNI: {socio.dni}
                  </span>

                  <span
                    className="mt-1 block text-sm
                      text-ui-text-secondary"
                  >
                    Plan: {socio.planes?.nombre ?? "Sin plan"}
                  </span>

                  <span
                    className="mt-2 block text-sm
                      font-semibold text-ui-primary"
                  >
                    Seleccionar socio
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
