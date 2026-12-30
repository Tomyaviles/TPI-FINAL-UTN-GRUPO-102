# Matriz de Trazabilidad

**Proyecto:** Sistema de Gestión para Gimnasios Multisede
**Grupo:** 102

La matriz vincula cada requerimiento con el caso de uso que lo cubre, las reglas de negocio que aplica, el módulo, las tablas de la base y los archivos donde está implementado. Sirve para comprobar que **todo requerimiento tiene diseño e implementación** y que **todo lo implementado responde a un requerimiento**.

Documentos relacionados: [Requerimientos](./Requerimientos.md) · [Casos de Uso](./CASOS_DE_USO.md) · [Reglas de Negocio](./REGLAS_NEGOCIO.md) · [Módulos](./MODULOS.md) · [Esquema BD](./ESQUEMA_BD.md)

**Estados:** ✅ Implementado · 🟡 En desarrollo · ⬜ Diseñado (sin código)

---

## 1. Requerimientos funcionales — núcleo mínimo

| RF | Descripción corta | CU | RN | Módulo | Tablas | Implementación | Estado |
|---|---|---|---|---|---|---|---|
| RF-01 | Inicio de sesión | CU-01 | RN-01 | 1 | `auth.users` | `app/(auth)/login/`, `middleware.ts` | ✅ |
| RF-02 | Control de roles y permisos | CU-01, CU-02 | RN-02, RN-03, RN-04, RN-11 | 1 | `perfiles` | `lib/auth.ts`, `lib/permisos.ts`, `app/usuarios/`, migraciones `politicas_*` | ✅ |
| RF-03 | Alta de socio sin cuenta | CU-05 | RN-10 | 2 | `socios.user_id` | `app/socios/actions.ts` | ✅ |
| RF-04 | Gestión de sedes | CU-03 | RN-04, RN-05 | 2 | `sedes` | `app/sedes/` | ✅ |
| RF-05 | Ficha del socio (ABM) | CU-05, CU-06, CU-08 | RN-08, RN-09, RN-12, RN-13 | 2 | `socios` | `app/socios/`, `components/socios/` | ✅ |
| RF-06 | Búsqueda y filtro de socios | CU-07 | RN-11, RN-13 | 2 | `socios` | `app/socios/page.tsx`, `lib/estado-cuota.ts` | ✅ |
| RF-07 | Gestión de planes | CU-04 | RN-06, RN-07 | 3 | `planes` | `app/planes/`, `components/planes/` | ✅ |
| RF-08 | Registro de pagos | CU-09 | RN-15, RN-17, RN-26 | 4 | `pagos` | `components/cobros/`, `registrar_pago_idempotente()` | ✅ |
| RF-09 | Actualización automática del vencimiento | CU-09 | RN-16, RN-26, RN-27, RN-28 | 4 | `pagos`, `socios` | `registrar_pago_idempotente()`, `calcular_nuevo_vencimiento()` | ✅ |
| RF-10 | Detección de morosidad | CU-10 | RN-14, RN-28 | 4 | `socios`, `planes`, `sedes` | `v_socios_morosos`, `lib/estado-cuota.ts`, `TablaMoroso.tsx` | ✅ |
| RF-11 | Validación de acceso mediante DNI | CU-11 | RN-14, RN-19, RN-22, RN-28 | 5 | `socios` | `app/ingreso/`, `components/ingreso/`, `validar_ingreso()` | ✅ |
| RF-12 | Registro de asistencia multisede | CU-11, CU-12 | RN-20, RN-21 | 5 | `asistencias` | `app/ingreso/`, `validar_ingreso()` | ✅ |
| RF-13 | Credencial / token QR | CU-11 | RN-19 | 5 | `socios` | Pendiente de implementación | ⬜ |
| RF-14 | Dashboard de métricas | CU-13 | RN-23, RN-24, RN-25, RN-28 | 6 | `socios`, `pagos`, `planes` | `app/dashboard/`, `lib/metricas.ts`, `lib/estado-cuota.ts` | ✅ |

## 2. Requerimientos funcionales — deseables

| RF | Descripción corta | CU | Módulo | Estado |
|---|---|---|---|---|
| RF-15 | Avisos por correo | CU-14 | 7 · Notificaciones | ⬜ Fuera del núcleo |
| RF-16 | Portal del socio | CU-15 | 8 · Portal del Socio | ⬜ Fuera del núcleo |
| RF-17 | Asignación de rutinas | CU-16 | 9 · Rutinas | ⬜ Fuera del núcleo |
| RF-18 | Reserva de clases | CU-17 | 10 · Reserva de Clases | ⬜ Fuera del núcleo |

## 3. Requerimientos no funcionales

| RNF | Descripción corta | Cómo se cumple | Cómo se verifica |
|---|---|---|---|
| RNF-01 | Validación de ingreso ≤ 500 ms | Consulta por DNI (columna con índice `UNIQUE`) en una sola llamada | Medir tiempo de respuesta en la pestaña Red del navegador |
| RNF-02 | Dashboard y listado ≤ 2 s | Consultas en paralelo (`Promise.all`) y solo las columnas necesarias | Medir con Lighthouse / pestaña Red |
| RNF-03 | HTTPS / TLS | Vercel y Supabase sirven todo por HTTPS | Revisar el certificado en el navegador |
| RNF-04 | Integridad referencial | Claves foráneas y `ON DELETE CASCADE` en `pagos` y `asistencias` | `supabase/migrations/esquema_inicial.sql` |
| RNF-05 | Disponibilidad ≥ 99,5 % | Servicios administrados (Vercel + Supabase) | SLA de los proveedores |
| RNF-06 | Escalabilidad multisede | `sede_id` en socios, asistencias y perfiles; RLS por sede | Crear una sede nueva y operar sin cambiar código |
| RNF-07 | Diseño responsive | Tailwind CSS con breakpoints (`md:`) | Probar en celular y escritorio |
| RNF-08 | Ingreso en ≤ 2 acciones | Pantalla de ingreso con un solo campo y resultado inmediato | Prueba manual con cronómetro |
| RNF-09 | Repositorio único Next.js + TS | Un solo repo con front, back y migraciones | Estructura del repositorio |

## 4. Matriz Casos de Uso × Actores

| CU | Administrador | Recepción | Profesor | Socio |
|---|:---:|:---:|:---:|:---:|
| CU-01 Iniciar sesión | ✔ | ✔ | ✔ | ✔ |
| CU-02 Crear usuario del personal | ✔ | | | |
| CU-03 Gestionar sedes | ✔ | | | |
| CU-04 Gestionar planes | ✔ | | | |
| CU-05 Registrar socio | ✔ | ✔ (su sede) | | |
| CU-06 Modificar socio | ✔ | ✔ (su sede) | | |
| CU-07 Buscar y filtrar socios | ✔ | ✔ (su sede) | ✔ (su sede) | |
| CU-08 Suspender socio | ✔ | | | |
| CU-09 Registrar pago | ✔ | ✔ (su sede) | | |
| CU-10 Consultar morosos | ✔ | ✔ (su sede) | | |
| CU-11 Validar ingreso | ✔ | ✔ (sede de ingreso) | | ✔ (presenta DNI) |
| CU-12 Consultar asistencias | ✔ | | ✔ (su sede) | |
| CU-13 Ver dashboard | ✔ | | | |

## 5. Matriz Módulos × Tablas

| Módulo | `sedes` | `planes` | `socios` | `pagos` | `asistencias` | `perfiles` |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| 1. Autenticación y Roles | L | | | | | C/L |
| 2. Socios y Sedes | C/L/M | L | C/L/M | | | |
| 3. Planes | | C/L/M/B | L | | | |
| 4. Cobros | | L | L/M | C/L | | |
| 5. Ingreso y Asistencia | L | | L | | C/L | |
| 6. Dashboard | L | L | L | L | | |

C = crea · L = lee · M = modifica · B = borra

## 6. Cobertura

- Los **14 RF del núcleo** tienen caso de uso, regla de negocio, módulo y tabla asignados.
- **13 de 14** están implementados y **1** solo diseñado (RF-13, QR).
- Los **4 RF deseables** tienen caso de uso y módulo definidos, y quedan fuera del núcleo mínimo.
- Todas las pantallas del sistema (`src/app/*`) responden a al menos un RF.


## 7. Evidencia de pruebas automatizadas

| Área | Archivo de pruebas | Casos aprobados |
|---|---|---:|
| Búsqueda de socios | busqueda-socios.test.ts | 25 |
| Atomicidad de cobros | cobros-atomicidad.test.ts | 3 |
| Idempotencia de cobros | cobros-idempotencia.test.ts | 30 |
| Estados de cuota | estado-cuota.test.ts | 12 |
| Métricas | metricas.test.ts | 11 |
| Validaciones de cobros | validaciones-cobros.test.ts | 51 |
| Operaciones de cobro | operaciones-cobros.test.ts | 40 |
| Respuestas idempotentes | respuestas-idempotentes.test.ts | 20 |
| Menú y navegación | menu.test.ts | 5 |
| Socios | socios.test.ts | 15 |
| Morosidad | morosidad.test.ts | 21 |
| Control de ingreso | ingreso.test.ts | 16 |
| Cobros | cobros.test.ts | 30 |
| Permisos | permisos-base.test.ts | 24 |
| **Total** | **14 archivos** | **303** |

### Resultado de la integración local

- TypeScript: sin errores informados.
- ESLint: sin errores informados.
- Vitest: 303 de 303 pruebas aprobadas.
- Commit de referencia: 3e80850.
- Fecha de verificación: 30/12/2026.

El estado Implementado indica disponibilidad del código
en la versión integrada, publicada en Vercel el 30/12/2026.

Las pruebas automatizadas se complementaron con
verificaciones SQL sobre Supabase y pruebas manuales.

RF-13 continúa pendiente.

## 8. Validación final de la integración

Fecha de referencia: 28/12/2026.
Commit de código verificado: 66195b4.

| Verificación | Resultado |
|---|---|
| TypeScript | Sin errores |
| ESLint | Sin errores |
| Vitest | 303/303 aprobadas |
| Archivos de pruebas | 14/14 aprobados |
| Build de producción | Aprobado |
| Integración SQL funcional | 15/15 aprobadas |
| Seguridad SQL | 13 aprobadas |
| SEG-08 | No ejecutada |
| Revalidación de navegación | 5/5 aprobadas |
| Socios temporales restantes | 0 |
| Planes temporales restantes | 0 |

### 8.1. Auditoría de interfaz

Se realizaron auditorías Lighthouse sobre nueve pantallas
de la aplicación integrada ejecutada localmente.

| Pantalla | Rendimiento | Accesibilidad | Buenas prácticas | SEO |
|---|---:|---:|---:|---:|
| Dashboard | 91 | 100 | 100 | 100 |
| Socios | 99 | 100 | 100 | 100 |
| Ficha de socio | 90 | 100 | 100 | 100 |
| Planes | 100 | 100 | 100 | 100 |
| Sedes | 100 | 100 | 100 | 100 |
| Cobros | 100 | 100 | 100 | 100 |
| Ingreso | 100 | 100 | 100 | 100 |
| Usuarios | 100 | 100 | 100 | 100 |
| Login | 100 | 100 | 100 | 91 |
| Promedio | 97,78 | 100 | 100 | 99 |

Se realizaron diez mediciones válidas sobre nueve pantallas.
La ficha de socio fue auditada en dos oportunidades,
con resultados equivalentes. La tabla utiliza una medición
por pantalla.

Las auditorías corresponden a la etapa previa a la
corrección final de navegación.

### 8.2. Accesibilidad manual

| Área | Resultado inicial |
|---|---:|
| Navegación por teclado en login | 8/8 |
| Navegación interna por teclado | 8/10 |
| Lector de pantalla | 10/10 |
| Zoom al 200 % | 10/10 |
| Adaptación a 320 px | 10/10 |
| Simulación de deficiencias de visión cromática | 10/10 |
| Total inicial | 56/58 |

Las incidencias de navegación se revisaron posteriormente
mediante comprobaciones manuales específicas.

### 8.3. Incidencias

| ID | Descripción | Estado |
|---|---|---|
| INC-001 | Dificultad inicial al abrir una ficha | No reproducida posteriormente |
| INC-002 | Enlace de retorno al listado de socios | Corregida y revalidada |
| INC-003 | Posible bloqueo de navegación por teclado | No reproducido en revalidación |
| INC-004 | Desplazamiento horizontal observado en Cobros | No reproducido en prueba responsive |

La corrección de INC-002 se registró en el commit 66195b4.
El retorno mediante mouse y teclado fue validado manualmente.

### 8.4. Alcance y limitaciones

Las verificaciones SQL se realizaron sobre Supabase mediante
transacciones con ROLLBACK. Los conteos posteriores
coincidieron con los registros previos.

Estas verificaciones no equivalen a pruebas E2E completas
de cobros e ingresos desde la interfaz de producción.

La prueba SEG-08 permanece sin ejecutar.

Los resultados de Lighthouse no constituyen una certificación
de accesibilidad ni una auditoría integral WCAG.

No se acreditaron mediante estas pruebas todos los objetivos
de rendimiento, disponibilidad, concurrencia y seguridad.

El QR (RF-13) y la publicación de la versión integrada
permanecen pendientes.
