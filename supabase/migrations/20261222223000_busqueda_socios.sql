
-- Búsqueda de socios sin distinción de tildes ni mayúsculas.
-- Conserva las políticas RLS existentes.
-- Normaliza espacios, tabulaciones y saltos de línea.
-- Limita los resultados a cinco socios.

BEGIN;

CREATE EXTENSION IF NOT EXISTS unaccent
WITH SCHEMA extensions;

CREATE OR REPLACE FUNCTION public.buscar_socios_cobros(
    p_busqueda text
)
RETURNS SETOF public.socios
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    WITH consulta AS (
        SELECT lower(
            extensions.unaccent(
                btrim(
                    regexp_replace(
                        coalesce(p_busqueda, ''),
                        '[[:space:]]+',
                        ' ',
                        'g'
                    )
                )
            )
        ) AS termino
    )
    SELECT s.*
    FROM public.socios AS s
    CROSS JOIN consulta AS c
    WHERE
        public.mi_rol() IN ('admin', 'recepcion')
        AND char_length(c.termino) BETWEEN 2 AND 120
        AND (
            strpos(s.dni::text, c.termino) > 0
            OR NOT EXISTS (
                SELECT 1
                FROM unnest(
                    string_to_array(c.termino, ' ')
                ) AS palabra(valor)
                WHERE strpos(
                    lower(
                        extensions.unaccent(
                            concat_ws(
                                ' ',
                                s.nombre,
                                s.apellido
                            )
                        )
                    ),
                    palabra.valor
                ) = 0
            )
        )
    ORDER BY
        CASE
            WHEN s.dni::text = c.termino THEN 0
            ELSE 1
        END,
        s.apellido,
        s.nombre,
        s.id
    LIMIT 5;
$$;

REVOKE ALL
ON FUNCTION public.buscar_socios_cobros(text)
FROM PUBLIC, anon;

GRANT EXECUTE
ON FUNCTION public.buscar_socios_cobros(text)
TO authenticated;

COMMIT;
