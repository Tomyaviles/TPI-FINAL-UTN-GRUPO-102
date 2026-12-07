-- 1. Vista de socios morosos con security_invoker para respetar RLS por sede
CREATE OR REPLACE VIEW public.v_socios_morosos
WITH (security_invoker = true) AS
SELECT 
    s.id AS socio_id,
    s.nombre,
    s.apellido,
    s.dni,
    s.email,
    s.telefono,
    s.fecha_vencimiento,
    s.estado_cuota,
    s.sede_id,
    se.nombre AS sede_nombre,
    p.nombre AS plan_nombre,
    p.precio AS plan_precio,
    (CURRENT_DATE - s.fecha_vencimiento) AS dias_atraso
FROM socios s
JOIN sedes se ON s.sede_id = se.id
JOIN planes p ON s.plan_id = p.id
WHERE s.fecha_vencimiento < CURRENT_DATE 
   OR s.estado_cuota = 'vencido';

-- 2. Función para calcular el nuevo vencimiento
CREATE OR REPLACE FUNCTION public.calcular_nuevo_vencimiento(p_socio_id UUID)
RETURNS DATE AS $$
DECLARE
    v_fecha_vencimiento_actual DATE;
    v_duracion_dias INT;
    v_nuevo_vencimiento DATE;
BEGIN
    SELECT s.fecha_vencimiento, p.duracion_dias 
    INTO v_fecha_vencimiento_actual, v_duracion_dias
    FROM socios s
    JOIN planes p ON s.plan_id = p.id
    WHERE s.id = p_socio_id;

    IF v_fecha_vencimiento_actual >= CURRENT_DATE THEN
        v_nuevo_vencimiento := v_fecha_vencimiento_actual + v_duracion_dias;
    ELSE
        v_nuevo_vencimiento := CURRENT_DATE + v_duracion_dias;
    END IF;

    RETURN v_nuevo_vencimiento;
END;
$$ LANGUAGE plpgsql;

-- 3. Función para registrar el pago y actualizar el socio
CREATE OR REPLACE FUNCTION public.registrar_pago(
    p_socio_id UUID,
    p_monto DECIMAL,
    p_metodo_pago VARCHAR,
    p_periodo_mes INT,
    p_periodo_anio INT
)
RETURNS JSONB AS $$
DECLARE
    v_nueva_fecha DATE;
BEGIN
    v_nueva_fecha := calcular_nuevo_vencimiento(p_socio_id);

    INSERT INTO pagos (socio_id, monto, metodo_pago, fecha_pago, periodo_mes, periodo_anio)
    VALUES (p_socio_id, p_monto, p_metodo_pago, NOW(), p_periodo_mes, p_periodo_anio);

    UPDATE socios
    SET fecha_vencimiento = v_nueva_fecha,
        estado_cuota = 'al_dia'
    WHERE id = p_socio_id;

    RETURN jsonb_build_object('success', true, 'nueva_fecha_vencimiento', v_nueva_fecha);
END;
$$ LANGUAGE plpgsql;