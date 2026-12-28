
BEGIN;

CREATE OR REPLACE VIEW public.v_socios_morosos
WITH (security_invoker = true) AS

WITH fecha_actual AS (
    SELECT (
        CURRENT_TIMESTAMP
        AT TIME ZONE 'America/Argentina/Buenos_Aires'
    )::date AS hoy
)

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
    CASE
        WHEN s.fecha_vencimiento IS NULL THEN NULL
        ELSE GREATEST(f.hoy - s.fecha_vencimiento, 0)
    END AS dias_atraso

FROM public.socios AS s

LEFT JOIN public.sedes AS se
    ON s.sede_id = se.id

LEFT JOIN public.planes AS p
    ON s.plan_id = p.id

CROSS JOIN fecha_actual AS f

WHERE
    s.estado_cuota IS DISTINCT FROM 'al_dia'
    OR s.fecha_vencimiento IS NULL
    OR s.fecha_vencimiento < f.hoy;

COMMIT;
