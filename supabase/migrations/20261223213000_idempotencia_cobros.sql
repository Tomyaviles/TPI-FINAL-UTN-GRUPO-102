
BEGIN;

-- Idempotencia del registro de pagos.
-- Conserva los pagos históricos y las políticas RLS.

ALTER TABLE public.pagos
    ADD COLUMN operacion_id UUID,
    ADD COLUMN vencimiento_resultante DATE;

-- Los pagos históricos pueden conservar valores NULL.
CREATE UNIQUE INDEX ux_pagos_operacion_id
    ON public.pagos (operacion_id)
    WHERE operacion_id IS NOT NULL;

-- Registro idempotente de pagos.


CREATE OR REPLACE FUNCTION public.registrar_pago_idempotente(
    p_operacion_id UUID,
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
    v_pago public.pagos%ROWTYPE;
    v_nueva_fecha DATE;
BEGIN
    -- Validar autorización.

    IF public.mi_rol() IS NULL
       OR public.mi_rol() NOT IN ('admin', 'recepcion') THEN
        RAISE EXCEPTION 'No tiene permisos para registrar pagos'
            USING ERRCODE = '42501';
    END IF;

    -- Validar identificadores.

    IF p_operacion_id IS NULL THEN
        RAISE EXCEPTION 'Identificador de operación obligatorio'
            USING ERRCODE = '22023';
    END IF;

    IF p_socio_id IS NULL THEN
        RAISE EXCEPTION 'Debe seleccionar un socio'
            USING ERRCODE = '22023';
    END IF;

    -- Validar importe.

    IF p_monto IS NULL
       OR p_monto <= 0
       OR p_monto > 99999999.99
       OR p_monto <> round(p_monto, 2) THEN
        RAISE EXCEPTION 'El monto del pago no es válido'
            USING ERRCODE = '22023';
    END IF;

    -- Validar método de pago.

    IF p_metodo_pago IS NULL
       OR p_metodo_pago NOT IN (
           'efectivo',
           'transferencia',
           'mercadopago'
       ) THEN
        RAISE EXCEPTION 'Método de pago no válido'
            USING ERRCODE = '22023';
    END IF;

    -- Validar período.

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

    -- Serializar solicitudes con el mismo identificador.
    -- El bloqueo se libera al finalizar la transacción.

    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended(
            p_operacion_id::text,
            0
        )
    );

    -- Bloquear al socio y verificar acceso mediante RLS.

    PERFORM s.id
    FROM public.socios AS s
    WHERE s.id = p_socio_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Socio inexistente o no autorizado'
            USING ERRCODE = '42501';
    END IF;

    -- Buscar una operación previamente registrada.

    SELECT p.*
    INTO v_pago
    FROM public.pagos AS p
    WHERE p.operacion_id = p_operacion_id;

    IF FOUND THEN

        -- Una clave no puede reutilizarse con otros datos.

        IF v_pago.socio_id IS DISTINCT FROM p_socio_id
           OR v_pago.monto IS DISTINCT FROM p_monto
           OR v_pago.metodo_pago IS DISTINCT FROM p_metodo_pago
           OR v_pago.periodo_mes IS DISTINCT FROM p_periodo_mes
           OR v_pago.periodo_anio IS DISTINCT FROM p_periodo_anio THEN

            RAISE EXCEPTION
                'El identificador corresponde a otra operación'
                USING ERRCODE = '22023';

        END IF;

        IF v_pago.vencimiento_resultante IS NULL THEN
            RAISE EXCEPTION
                'La operación existente requiere revisión'
                USING ERRCODE = '22023';
        END IF;

        -- Devolver el resultado original sin volver a cobrar.

        RETURN jsonb_build_object(
            'success', true,
            'pago_id', v_pago.id,
            'operacion_id', v_pago.operacion_id,
            'nueva_fecha_vencimiento',
                v_pago.vencimiento_resultante,
            'reutilizado', true
        );

    END IF;

    -- Calcular el nuevo vencimiento.

    v_nueva_fecha :=
        public.calcular_nuevo_vencimiento(p_socio_id);

    -- Registrar el pago junto con su identificador.

    INSERT INTO public.pagos (
        socio_id,
        monto,
        metodo_pago,
        fecha_pago,
        periodo_mes,
        periodo_anio,
        operacion_id,
        vencimiento_resultante
    )
    VALUES (
        p_socio_id,
        p_monto,
        p_metodo_pago,
        NOW(),
        p_periodo_mes,
        p_periodo_anio,
        p_operacion_id,
        v_nueva_fecha
    )
    RETURNING *
    INTO v_pago;

    -- Actualizar la membresía en la misma transacción.

    UPDATE public.socios
    SET
        fecha_vencimiento = v_nueva_fecha,
        estado_cuota = 'al_dia'
    WHERE id = p_socio_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'No se pudo actualizar la membresía'
            USING ERRCODE = '42501';
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'pago_id', v_pago.id,
        'operacion_id', v_pago.operacion_id,
        'nueva_fecha_vencimiento', v_nueva_fecha,
        'reutilizado', false
    );

END;
$$;

-- Permisos de ejecución.


REVOKE ALL ON FUNCTION
    public.registrar_pago_idempotente(
        UUID, UUID, DECIMAL, VARCHAR, INT, INT
    )
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
    public.registrar_pago_idempotente(
        UUID, UUID, DECIMAL, VARCHAR, INT, INT
    )
TO authenticated;

COMMIT;
