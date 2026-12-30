
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cerrarSesion } from "@/app/(auth)/login/actions";
import { NOMBRE_ROL, seccionesDelRol } from "@/lib/permisos";
import type { Rol } from "@/types/database";

type SidebarProps = {
  nombre: string | null;
  rol: Rol | null;
};

export default function Sidebar({ nombre, rol }: SidebarProps) {
  const pathname = usePathname();

  // El inicio de sesión no necesita el menú lateral.
  if (pathname.startsWith("/login")) return null;

  // Conservamos los permisos de navegación existentes.
  const secciones = seccionesDelRol(rol);

  return (
    <aside className="flex w-full shrink-0 flex-col bg-ui-navigation text-white md:min-h-screen md:w-64">
      {/* Identidad del sistema */}
      <header className="border-b border-slate-600 px-5 py-6">
        <p className="text-xl font-bold">
          Gestión Gimnasios
        </p>

        <p className="mt-1 text-sm text-slate-200">
          Sistema de gestión
        </p>
      </header>

      {/* Información del usuario */}
      <div className="border-b border-slate-600 px-5 py-4">
        <p className="break-words text-base font-semibold">
          {nombre ?? "Sin perfil"}
        </p>

        {rol && (
          <p className="mt-1 text-sm text-slate-200">
            {NOMBRE_ROL[rol]}
          </p>
        )}
      </div>

      {/* Navegación principal accesible */}
      <nav
        aria-label="Navegación principal"
        className="flex-1 px-3 py-4"
      >
        <ul className="grid gap-2 sm:grid-cols-2 md:grid-cols-1">
          {secciones.map((s) => {
            const activa =
              pathname === s.href ||
              pathname.startsWith(`${s.href}/`);

            return (
              <li key={s.href}>
                <Link
                  href={s.href}
                  prefetch={s.href === "/socios" ? false : undefined}
                  aria-current={activa ? "page" : undefined}
                  className={`flex min-h-11 items-center
                    justify-between gap-2 rounded-lg
                    px-4 py-3 text-base ${
                      activa
                        ? "bg-ui-primary font-semibold text-white"
                        : "text-slate-100 hover:bg-slate-700"
                    }`}
                >
                  <span>
                    {s.label === "Dashboard"
                      ? "Panel principal"
                      : s.label}
                  </span>

                  {activa && (
                    <span aria-hidden="true">✓</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Cierre de sesión */}
      <div className="border-t border-slate-600 p-3">
        <form action={cerrarSesion}>
          <button
            type="submit"
            className="min-h-11 w-full rounded-lg
              px-4 py-3 text-left text-base
              font-medium text-slate-100
              hover:bg-slate-700"
          >
            Cerrar sesión
          </button>
        </form>
      </div>
    </aside>
  );
}
