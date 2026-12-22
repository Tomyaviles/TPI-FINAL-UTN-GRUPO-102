
"use client";

import { useActionState, useState } from "react";
import { crearUsuario, type EstadoForm } from "./actions";
import type { Sede } from "@/types/database";

const estadoInicial: EstadoForm = {
  error: null,
  ok: null,
};

const claseInput =
  "mt-2 min-h-12 w-full rounded-lg border " +
  "border-ui-border bg-ui-surface px-3 py-3 " +
  "text-base text-ui-text";

const claseLabel =
  "block text-base font-medium text-ui-text";

export default function FormUsuario({
  sedes,
}: {
  sedes: Pick<Sede, "id" | "nombre">[];
}) {
  const [estado, formAction, cargando] =
    useActionState(crearUsuario, estadoInicial);

  const [mostrarPassword, setMostrarPassword] =
    useState(false);

  return (
    <form
      key={estado.ok ?? "form"}
      action={formAction}
      aria-labelledby="titulo-nuevo-usuario"
      aria-busy={cargando}
      className="rounded-xl border border-slate-300
        bg-ui-surface p-5 sm:p-6"
    >
      <h2
        id="titulo-nuevo-usuario"
        className="text-xl font-semibold text-ui-text"
      >
        Nuevo usuario
      </h2>

      <p className="mt-2 text-ui-text-secondary">
        Registrá un integrante del personal y
        asignale una sede y un rol.
      </p>

      <p className="mt-2 text-sm text-ui-text-secondary">
        Todos los campos son obligatorios.
      </p>

      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="usuario-nombre"
            className={claseLabel}
          >
            Nombre y apellido
          </label>

          <input
            id="usuario-nombre"
            name="nombre"
            autoComplete="off"
            required
            className={claseInput}
          />
        </div>

        <div>
          <label
            htmlFor="usuario-email"
            className={claseLabel}
          >
            Correo electrónico
          </label>

          <input
            id="usuario-email"
            name="email"
            type="email"
            autoComplete="off"
            required
            className={claseInput}
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="usuario-password"
            className={claseLabel}
          >
            Contraseña inicial
          </label>

          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-1">
              <input
                id="usuario-password"
                name="password"
                type={mostrarPassword ? "text" : "password"}
                autoComplete="new-password"
                aria-describedby="ayuda-password"
                minLength={6}
                required
                className={claseInput}
              />
            </div>

            <button
              type="button"
              aria-controls="usuario-password"
              onClick={() =>
                setMostrarPassword((valor) => !valor)
              }
              className="min-h-12 rounded-lg border
                border-ui-border px-4 py-2
                font-medium text-ui-text
                hover:bg-slate-100"
            >
              {mostrarPassword ? "Ocultar" : "Mostrar"}
              <span className="sr-only">
                {" "}contraseña
              </span>
            </button>
          </div>

          <p
            id="ayuda-password"
            className="mt-2 text-sm text-ui-text-secondary"
          >
            Mínimo 6 caracteres.
          </p>
        </div>

        <div>
          <label
            htmlFor="usuario-rol"
            className={claseLabel}
          >
            Rol
          </label>

          <select
            id="usuario-rol"
            name="rol"
            required
            className={claseInput}
          >
            <option value="recepcion">Recepción</option>
            <option value="profesor">Profesor</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="usuario-sede"
            className={claseLabel}
          >
            Sede
          </label>

          <select
            id="usuario-sede"
            name="sede_id"
            required
            className={claseInput}
          >
            <option value="">Seleccionar sede</option>

            {sedes.map((sede) => (
              <option key={sede.id} value={sede.id}>
                {sede.nombre}
              </option>
            ))}
          </select>
        </div>
      </div>

      {estado.error && (
        <div
          role="alert"
          className="mt-5 rounded-lg border
            border-ui-error bg-red-50 p-4
            text-ui-error"
        >
          <p className="font-semibold">
            No se pudo crear el usuario
          </p>

          <p className="mt-1">{estado.error}</p>
        </div>
      )}

      {estado.ok && (
        <div
          role="status"
          className="mt-5 rounded-lg border
            border-ui-success bg-green-50 p-4
            text-ui-success"
        >
          <p className="font-semibold">
            Operación exitosa
          </p>

          <p className="mt-1">{estado.ok}</p>
        </div>
      )}

      <button
        type="submit"
        disabled={cargando}
        className="mt-6 min-h-12 w-full rounded-lg
          bg-ui-primary px-6 py-3 text-base
          font-semibold text-white
          hover:bg-ui-primary-hover
          disabled:cursor-not-allowed
          disabled:opacity-60 sm:w-auto"
      >
        {cargando ? "Creando usuario..." : "Crear usuario"}
      </button>

      <p
        role="status"
        className="mt-2 text-sm text-ui-text-secondary"
      >
        {cargando
          ? "Procesando la solicitud. Por favor, esperá."
          : ""}
      </p>
    </form>
  );
}
