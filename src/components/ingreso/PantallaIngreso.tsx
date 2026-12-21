"use client";

import { useActionState, useState } from "react";
import { validarIngreso, type EstadoIngreso } from "@/app/ingreso/actions";
import type { Sede } from "@/types/database";

const estadoInicial: EstadoIngreso = {
  permitido: null,
  mensaje: "",
  dni: "",
  nombre: null,
  vencimiento: null,
};

// "2026-12-31" -> "31/12/2026". Sin usar Date, así no cambia el día por la zona horaria.
function formatearFecha(fecha: string) {
  const [anio, mes, dia] = fecha.split("-");
  return `${dia}/${mes}/${anio}`;
}

// Recepción escribe el DNI y aprieta Enter: dos acciones (RN-22).
// Al admin, que no tiene sede, se le muestra para elegir dónde registra el ingreso.
export default function PantallaIngreso({
  sedes,
  nombreSede,
}: {
  sedes: Sede[];
  nombreSede: string | null;
}) {
  const [estado, formAction, cargando] = useActionState(validarIngreso, estadoInicial);
  // La sede va en el estado para que no se borre cuando el formulario se limpia
  const [sedeId, setSedeId] = useState(sedes[0]?.id ?? "");

  return (
    <div className="max-w-xl">
      <form action={formAction} className="rounded border border-slate-200 bg-white p-4">
        {nombreSede ? (
          <p className="text-sm text-slate-500">
            Registrando ingresos en <b>{nombreSede}</b>
          </p>
        ) : (
          <label className="block text-sm">
            Sede donde se registra el ingreso
            <select
              name="sede_id"
              value={sedeId}
              onChange={(e) => setSedeId(e.target.value)}
              required
              className="mt-1 block w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {sedes.map((sede) => (
                <option key={sede.id} value={sede.id}>
                  {sede.nombre}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="mt-4 block text-sm font-medium">
          DNI del socio
          <input
            name="dni"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            required
            placeholder="Ej: 30111222"
            className="mt-1 block w-full rounded border border-slate-300 px-4 py-3 text-lg"
          />
        </label>

        <button
          type="submit"
          disabled={cargando}
          className="mt-4 w-full rounded bg-slate-900 py-3 font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {cargando ? "Validando..." : "Validar ingreso (Enter)"}
        </button>
      </form>

      <Resultado estado={estado} />
    </div>
  );
}

// Cartel grande: verde si puede entrar, rojo si no, gris si hubo un error
function Resultado({ estado }: { estado: EstadoIngreso }) {
  if (!estado.mensaje) return null;

  if (estado.permitido === null) {
    return (
      <p className="mt-6 rounded bg-amber-50 p-4 text-sm text-amber-800">{estado.mensaje}</p>
    );
  }

  const colores = estado.permitido
    ? "border-green-600 bg-green-50 text-green-900"
    : "border-red-600 bg-red-50 text-red-900";

  return (
    <div className={`mt-6 rounded-lg border-2 p-6 text-center ${colores}`}>
      <p className="text-3xl font-extrabold">
        {estado.permitido ? "PUEDE INGRESAR" : "NO PUEDE INGRESAR"}
      </p>
      <p className="mt-2 text-lg font-medium">{estado.nombre ?? `DNI ${estado.dni}`}</p>
      <p className="mt-1">{estado.mensaje}</p>
      {estado.vencimiento && (
        <p className="mt-1 text-sm">Cuota hasta el {formatearFecha(estado.vencimiento)}</p>
      )}
    </div>
  );
}
