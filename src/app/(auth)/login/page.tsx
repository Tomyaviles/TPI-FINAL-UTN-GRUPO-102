
"use client";

import { useActionState, useState } from "react";
import { iniciarSesion, type EstadoLogin } from "./actions";

const estadoInicial: EstadoLogin = {
  error: null,
};

export default function LoginPage() {
  const [estado, formAction, cargando] = useActionState(
    iniciarSesion,
    estadoInicial
  );

  const [mostrarPassword, setMostrarPassword] = useState(false);

  return (
    <div className="flex min-h-[85dvh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">

        {/* Identidad del sistema */}
        <header className="mb-8 text-center">
          <div
            aria-hidden="true"
            className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-ui-navigation text-white"
          >
            <svg
              width="34"
              height="34"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m6.5 6.5 11 11" />
              <path d="m21 21-1-1" />
              <path d="m3 3 1 1" />
              <path d="m18 22 4-4" />
              <path d="m2 6 4-4" />
              <path d="m3 10 7-7" />
              <path d="m14 21 7-7" />
            </svg>
          </div>

          <p className="text-2xl font-bold tracking-tight text-ui-text">
            Gestión Gimnasios
          </p>

          <p className="mt-2 text-sm text-ui-text-secondary">
            Sistema integral de gestión
          </p>
        </header>

        {/* Formulario de autenticación */}
        <section
          aria-labelledby="titulo-login"
          className="rounded-2xl border border-ui-border bg-ui-surface p-6 shadow-sm sm:p-8"
        >
          <h1
            id="titulo-login"
            className="text-2xl font-bold text-ui-text"
          >
            Iniciar sesión
          </h1>

          <p className="mt-2 text-sm leading-relaxed text-ui-text-secondary">
            Ingresá tus credenciales para acceder al sistema.
          </p>

          <form
            action={formAction}
            aria-labelledby="titulo-login"
            className="mt-6 space-y-5"
          >
            {/* Correo electrónico */}
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-semibold text-ui-text"
              >
                Correo electrónico
              </label>

              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                required
                placeholder="nombre@ejemplo.com"
                className="mt-2 min-h-12 w-full rounded-lg border border-ui-border bg-ui-surface px-4 py-3 text-base text-ui-text placeholder:text-ui-text-secondary"
              />
            </div>

            {/* Contraseña */}
            <div>
              <label
                htmlFor="password"
                className="block text-sm font-semibold text-ui-text"
              >
                Contraseña
              </label>

              <div className="relative mt-2">
                <input
                  id="password"
                  name="password"
                  type={mostrarPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  placeholder="Ingresá tu contraseña"
                  className="min-h-12 w-full rounded-lg border border-ui-border bg-ui-surface py-3 pl-4 pr-24 text-base text-ui-text placeholder:text-ui-text-secondary"
                />

                <button
                  type="button"
                  aria-controls="password"
                  aria-label={
                    mostrarPassword
                      ? "Ocultar contraseña"
                      : "Mostrar contraseña"
                  }
                  onClick={() =>
                    setMostrarPassword((anterior) => !anterior)
                  }
                  className="absolute inset-y-0 right-1 min-w-20 rounded-md px-2 text-sm font-semibold text-ui-primary hover:underline"
                >
                  {mostrarPassword ? "Ocultar" : "Mostrar"}
                </button>
              </div>
            </div>

            {/* Errores anunciados por lectores de pantalla */}
            <div role="alert" aria-atomic="true">
              {estado.error && (
                <div className="rounded-lg border border-ui-error p-3 text-sm text-ui-error">
                  <p className="font-semibold">
                    No se pudo iniciar sesión
                  </p>

                  <p className="mt-1">
                    {estado.error}
                  </p>
                </div>
              )}
            </div>

            {/* Botón principal */}
            <button
              type="submit"
              disabled={cargando}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-ui-primary px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-ui-primary-hover disabled:cursor-not-allowed disabled:opacity-70"
            >
              {cargando && (
                <span
                  aria-hidden="true"
                  className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent motion-reduce:animate-none"
                />
              )}

              {cargando
                ? "Iniciando sesión..."
                : "Ingresar al sistema"}
            </button>

            <span
              role="status"
              aria-live="polite"
              className="sr-only"
            >
              {cargando ? "Verificando credenciales." : ""}
            </span>
          </form>

          <div className="mt-6 border-t border-ui-border pt-5">
            <p className="flex items-center justify-center gap-2 text-center text-sm text-ui-text-secondary">
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11" />
                <path d="m9 12 2 2 4-4" />
              </svg>

              Acceso para usuarios autorizados
            </p>
          </div>
        </section>

        <footer className="mt-6 text-center">
          <p className="text-sm leading-relaxed text-ui-text-secondary">
            Si tenés problemas para ingresar, contactá al
            administrador del sistema.
          </p>
        </footer>
      </div>
    </div>
  );
}
