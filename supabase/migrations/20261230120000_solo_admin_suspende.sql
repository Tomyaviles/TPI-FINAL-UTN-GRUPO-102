-- RN-12: solo el admin puede suspender a un socio.
--
-- La política RLS deja que recepción edite los socios de su sede, pero no
-- distingue qué columna cambia. Este trigger rechaza el pase a 'suspendido'.
-- Registrar un pago sigue reactivando al socio, porque eso lo pasa a 'al_dia'.

CREATE OR REPLACE FUNCTION public.controlar_suspension()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.estado_cuota = 'suspendido' AND public.mi_rol() <> 'admin' THEN
    -- Si ya estaba suspendido se pueden editar los demás datos
    IF TG_OP = 'INSERT' OR OLD.estado_cuota IS DISTINCT FROM 'suspendido' THEN
      RAISE EXCEPTION 'Solo un administrador puede suspender a un socio'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS controlar_suspension ON public.socios;
CREATE TRIGGER controlar_suspension
  BEFORE INSERT OR UPDATE ON public.socios
  FOR EACH ROW EXECUTE FUNCTION public.controlar_suspension();
