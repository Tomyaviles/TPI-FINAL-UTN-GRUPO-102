-- Validación de ingreso por DNI y registro de asistencia (RF-11, RF-12).
--
-- Recepción solo ve a los socios de su sede (RLS), pero un socio puede entrar
-- a cualquier sede de la cadena (RN-21). Por eso la validación se hace en esta
-- función con SECURITY DEFINER, que puede buscar en todos los socios, y adentro
-- se controla quién la llama. A la pantalla solo le devuelve el resultado.

CREATE OR REPLACE FUNCTION public.validar_ingreso(p_dni TEXT, p_sede_id UUID DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rol TEXT := mi_rol();
  v_sede UUID;
  v_socio socios%ROWTYPE;
  v_motivo TEXT;
  -- Fecha de hoy en Argentina: el servidor de Supabase usa UTC y después
  -- de las 21 ya sería el día siguiente
  v_hoy DATE := (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date;
BEGIN
  -- Solo recepción y el admin controlan la puerta
  IF v_rol = 'recepcion' THEN
    v_sede := mi_sede();   -- recepción registra siempre en su propia sede
  ELSIF v_rol = 'admin' THEN
    v_sede := p_sede_id;   -- el admin no tiene sede: la elige en la pantalla
  ELSE
    RAISE EXCEPTION 'No tenés permiso para registrar ingresos';
  END IF;

  IF v_sede IS NULL THEN
    RAISE EXCEPTION 'Falta la sede donde se registra el ingreso';
  END IF;

  SELECT * INTO v_socio FROM socios WHERE dni = trim(p_dni);

  IF NOT FOUND THEN
    RETURN jsonb_build_object('permitido', false, 'motivo', 'No hay ningún socio con ese DNI.');
  END IF;

  -- RN-19: entra solo quien está al día y tiene la cuota sin vencer
  IF v_socio.estado_cuota = 'suspendido' THEN
    v_motivo := 'El socio está suspendido.';
  ELSIF v_socio.fecha_vencimiento IS NULL THEN
    v_motivo := 'El socio no tiene ninguna cuota paga.';
  ELSIF v_socio.fecha_vencimiento < v_hoy THEN
    v_motivo := 'La cuota está vencida.';
  ELSIF v_socio.estado_cuota IS DISTINCT FROM 'al_dia' THEN
    v_motivo := 'La cuota figura como vencida.';
  END IF;

  -- RN-20: solo se registra el ingreso autorizado, en la sede donde ocurre
  IF v_motivo IS NULL THEN
    INSERT INTO asistencias (socio_id, sede_id) VALUES (v_socio.id, v_sede);
  END IF;

  RETURN jsonb_build_object(
    'permitido', v_motivo IS NULL,
    'motivo', v_motivo,
    'nombre', v_socio.nombre || ' ' || v_socio.apellido,
    'fecha_vencimiento', v_socio.fecha_vencimiento
  );
END;
$$;

-- Sin sesión no se puede llamar. Igual, adentro se controla el rol.
REVOKE EXECUTE ON FUNCTION public.validar_ingreso(TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.validar_ingreso(TEXT, UUID) TO authenticated;
