
"use client";

import { useFormStatus } from "react-dom";

type Props = {
  texto: string;
  textoPendiente: string;
  className?: string;
};

export default function BotonGuardarPlan({
  texto,
  textoPendiente,
  className = "",
}: Props) {
  const { pending } = useFormStatus();

  return (
    <>
      <button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        className={`min-h-12 rounded-lg bg-ui-primary px-5 py-3 font-semibold text-white hover:bg-ui-primary-hover disabled:cursor-wait disabled:bg-slate-600 ${className}`}
      >
        {pending ? textoPendiente : texto}
      </button>

      <span role="status" className="sr-only">
        {pending ? textoPendiente : ""}
      </span>
    </>
  );
}
