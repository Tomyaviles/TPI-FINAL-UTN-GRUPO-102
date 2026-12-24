
"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { eliminarPlan } from "@/app/planes/actions";

type Props = {
  id: string;
  nombre: string;
};

function BotonesConfirmacion({
  cancelar,
}: {
  cancelar: () => void;
}) {
  const { pending } = useFormStatus();
  const cancelarRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelarRef.current?.focus();
  }, []);

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          ref={cancelarRef}
          type="button"
          onClick={cancelar}
          disabled={pending}
          className="min-h-12 rounded-lg border border-ui-border bg-white px-5 py-3 font-semibold text-ui-text disabled:opacity-50"
        >
          Cancelar
        </button>

        <button
          type="submit"
          disabled={pending}
          className="min-h-12 rounded-lg bg-ui-error px-5 py-3 font-semibold text-white hover:bg-red-800 disabled:opacity-50"
        >
          {pending ? "Eliminando..." : "Sí, eliminar plan"}
        </button>
      </div>

      <p role="status" className="text-sm text-ui-text-secondary">
        {pending ? "Procesando la eliminación del plan." : ""}
      </p>
    </>
  );
}

export default function PlanDeleteButton({ id, nombre }: Props) {
  const [confirmando, setConfirmando] = useState(false);
  const botonRef = useRef<HTMLButtonElement>(null);
  const restaurarFoco = useRef(false);
  const confirmacionId = useId();
  const tituloId = useId();

  useEffect(() => {
    if (!confirmando && restaurarFoco.current) {
      botonRef.current?.focus();
      restaurarFoco.current = false;
    }
  }, [confirmando]);

  function cancelar() {
    restaurarFoco.current = true;
    setConfirmando(false);
  }

  return (
    <div className="space-y-3">
      <button
        ref={botonRef}
        type="button"
        hidden={confirmando}
        aria-expanded={confirmando}
        aria-controls={confirmacionId}
        aria-label={`Eliminar plan ${nombre}`}
        onClick={() => setConfirmando(true)}
        className="min-h-12 rounded-lg border border-ui-error px-5 py-3 font-semibold text-ui-error hover:bg-red-50"
      >
        Eliminar plan
      </button>

      <div id={confirmacionId} hidden={!confirmando}>
        {confirmando && (
          <section
            aria-labelledby={tituloId}
            className="space-y-4 rounded-xl border border-ui-error bg-red-50 p-4"
          >
            <h4
              id={tituloId}
              className="font-bold text-ui-error"
            >
              Confirmar eliminación
            </h4>

            <p className="text-sm leading-relaxed text-ui-text">
              ¿Confirmás que querés eliminar el plan{" "}
              <strong>{nombre}</strong>?
            </p>

            <p className="text-sm text-ui-text-secondary">
              Esta acción no se puede deshacer. Si el plan
              está asociado a socios, el sistema impedirá
              su eliminación.
            </p>

            <form action={eliminarPlan} className="space-y-2">
              <input type="hidden" name="id" value={id} />

              <BotonesConfirmacion cancelar={cancelar} />
            </form>
          </section>
        )}
      </div>
    </div>
  );
}
