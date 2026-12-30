
BEGIN;

-- =====================================================
-- Validación y consistencia del registro de pagos.
-- Conserva las firmas originales de las funciones.
-- Respeta las políticas RLS existentes.
-- =====================================================

-- 1. Cálculo del nuevo vencimiento.

CREATE OR REPLACE FUNCTION public.calcular_nuevo_vencimiento(
    p_socio_id UUID
)
RETURNS DATE
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_fecha_actual DATE;
    v_fecha_vencimiento_actual DATE;
    v_duracion_dias INT;
BEGIN
    -- Validación explícita de autorización.
    IF public.mi_rol() IS NULL
       OR public.mi_rol() NOT IN ('admin', 'recepcion') THEN
        RAISE EXCEPTION 'No tiene permisos para calcular vencimientos'
            USING ERRCODE = '42501';
    END IF;

    -- Fecha correspondiente a Argentina.
    v_fecha_actual := (
        CURRENT_TIMESTAMP AT TIME ZONE
        'America/Argentina/Buenos_Aires'
    )::date;

    SELECT
        s.fecha_vencimiento,
        p.duracion_dias
    INTO
        v_fecha_vencimiento_actual,
        v_duracion_dias
    FROM public.socios AS s
    LEFT JOIN public.planes AS p
        ON s.plan_id = p.id
    WHERE s.id = p_socio_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Socio inexistente o no autorizado'
            USING ERRCODE = '42501';
    END IF;

    IF v_duracion_dias IS NULL
       OR v_duracion_dias <= 0 THEN
        RAISE EXCEPTION 'El socio debe tener un plan con duración válida'
            USING ERRCODE = '22023';
    END IF;

    -- Si todavía tiene días disponibles, se conservan.
    IF v_fecha_vencimiento_actual IS NOT NULL
       AND v_fecha_vencimiento_actual >= v_fecha_actual THEN

        RETURN v_fecha_vencimiento_actual + v_duracion_dias;

    END IF;

    -- Si está vencido o no tiene fecha, comienza desde hoy.
    RETURN v_fecha_actual + v_duracion_dias;

END;
$$;


-- 2. Registro seguro del pago.

CREATE OR REPLACE FUNCTION public.registrar_pago(
    p_socio_id UUID,
    p_monto DECIMAL,
    p_metodo_pago VARCHAR,
    p_periodo_mes INT,
    p_periodo_anio INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_nueva_fecha DATE;
BEGIN
    -- Solo administración y recepción pueden cobrar.
    IF public.mi_rol() IS NULL
       OR public.mi_rol() NOT IN ('admin', 'recepcion') THEN
        RAISE EXCEPTION 'No tiene permisos para registrar pagos'
            USING ERRCODE = '42501';
    END IF;

    -- Validación del socio.
    IF p_socio_id IS NULL THEN
        RAISE EXCEPTION 'Debe seleccionar un socio'
            USING ERRCODE = '22023';
    END IF;

    -- Validación del importe.
    -- Compatible con DECIMAL(10,2).
    IF p_monto IS NULL
       OR p_monto <= 0
       OR p_monto > 99999999.99
       OR p_monto <> round(p_monto, 2) THEN

        RAISE EXCEPTION 'El monto del pago no es válido'
            USING ERRCODE = '22023';

    END IF;

    -- Métodos admitidos por el sistema.
    IF p_metodo_pago IS NULL
       OR p_metodo_pago NOT IN (
           'efectivo',
           'transferencia',
           'mercadopago'
       ) THEN

        RAISE EXCEPTION 'Método de pago no válido'
            USING ERRCODE = '22023';

    END IF;

    -- Validación del período.
    IF p_periodo_mes IS NULL
       OR p_periodo_mes NOT BETWEEN 1 AND 12 THEN

        RAISE EXCEPTION 'El mes del período no es válido'
            USING ERRCODE = '22023';

    END IF;

    IF p_periodo_anio IS NULL
       OR p_periodo_anio NOT BETWEEN 1 AND 9999 THEN

        RAISE EXCEPTION 'El año del período no es válido'
            USING ERRCODE = '22023';

    END IF;

    -- Bloquea la fila durante la operación.
    -- Evita que dos cobros simultáneos calculen
    -- el vencimiento a partir de la misma fecha.
    PERFORM s.id
    FROM public.socios AS s
    WHERE s.id = p_socio_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Socio inexistente o no autorizado'
            USING ERRCODE = '42501';
    END IF;

    -- Calcula el vencimiento antes de insertar el pago.
    -- Si no existe un plan válido, la operación falla.
    v_nueva_fecha :=
        public.calcular_nuevo_vencimiento(p_socio_id);

    -- Registrar el pago.
    INSERT INTO public.pagos (
        socio_id,
        monto,
        metodo_pago,
        fecha_pago,
        periodo_mes,
        periodo_anio
    )
    VALUES (
        p_socio_id,
        p_monto,
        p_metodo_pago,
        NOW(),
        p_periodo_mes,
        p_periodo_anio
    );

    -- Actualizar la membresía.
    UPDATE public.socios
    SET
        fecha_vencimiento = v_nueva_fecha,
        estado_cuota = 'al_dia'
    WHERE id = p_socio_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'No se pudo actualizar la membresía'
            USING ERRCODE = '42501';
    END IF;

    -- Mantiene el contrato utilizado por el frontend.
    RETURN jsonb_build_object(
        'success', true,
        'nueva_fecha_vencimiento', v_nueva_fecha
    );

END;
$$;


-- 3. Restringir la ejecución a usuarios autenticados.

REVOKE ALL ON FUNCTION
    public.calcular_nuevo_vencimiento(UUID)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
    public.calcular_nuevo_vencimiento(UUID)
TO authenticated;


REVOKE ALL ON FUNCTION
    public.registrar_pago(UUID, DECIMAL, VARCHAR, INT, INT)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
    public.registrar_pago(UUID, DECIMAL, VARCHAR, INT, INT)
TO authenticated;

COMMIT;
