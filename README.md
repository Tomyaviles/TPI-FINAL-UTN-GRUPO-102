# Sistema de Gestión para Gimnasios (Multisede) — TPI UTN

Trabajo Final Integrador para la Tecnicatura Universitaria en Programación a Distancia (UTN).

---

## Integrantes (Grupo 102)
* **Franco Siri**
* **Tomás Avilés**
* **Israel García**

**Tutor asignado:** Gerardo A. Herrera Molas  
**Fecha de inicio:** Agosto 2026  
**Repositorio:** [TPI-FINAL-UTN-GRUPO-102](https://github.com/Tomyaviles/TPI-FINAL-UTN-GRUPO-102)  
**Sistema desplegado:** [gestion-gimnasios-utn.vercel.app](https://gestion-gimnasios-utn.vercel.app)  
**Informe final:** [Informe_Final.pdf](./docs/Informe_Final.pdf)  
**Video explicativo:** pendiente de publicación

---

## Descripción del Proyecto
Sistema web multisede enfocado en la administración integral de gimnasios. La solución permite centralizar el control de socios, la gestión de planes y cuotas mensuales, el registro automatizado de vencimientos y el control de ingresos/asistencia en tiempo real, con una interfaz adaptable a diferentes dispositivos. El portal de autogestión del socio queda previsto para una etapa posterior.

---

## Funcionalidades del Sistema

### 1. Autenticación y Gestión de Roles
- Inicio de sesión y permisos diferenciados según el rol: **Administrador**, **Recepción**, **Profesores** y **Socios**.
- Gestión de sesiones y seguridad de usuarios con Supabase Auth.

### 2. Gestión de Socios y Sedes
- Alta, baja, modificación y consulta de información personal de socios.
- Vinculación de socios y operadores a sedes específicas (soporte multisede).
- Búsqueda avanzada y filtrado dinámico por DNI, nombre o estado de cuenta.

### 3. Membresías y Cobros
- Administración de planes, tarifas y períodos de vigencia.
- Registro atómico de pagos y cálculo automático de vencimientos, con protección idempotente frente a reintentos.
- Identificación instantánea de socios morosos y estado de cuenta.

### 4. Control de Ingreso y Asistencia
- Verificación del estado de la membresía en tiempo real mediante API al momento del acceso.
- Registro automatizado de ingresos y asistencias discriminados por sede y franja horaria.
- Validación de ingreso mediante DNI. La generación de QR (RF-13) permanece pendiente.

### 5. Panel de Control (Dashboard)
- Indicadores básicos de gestión: total de socios activos, cobranza acumulada del mes y métricas de morosidad.

### Funcionalidades deseables (fuera del núcleo mínimo)
Se desarrollarán solo si los tiempos lo permiten (RF-15 a RF-18, módulos 7 a 11 en [`MODULOS.md`](./docs/MODULOS.md)):
- Notificaciones de vencimiento por correo electrónico.
- Portal del socio: consulta de cuota, vencimiento y carnet digital desde el celular.
- Gestión de rutinas por parte del profesor.
- Reserva de clases con cupo y lista de espera.
- Reportes avanzados de asistencia por sede y franja horaria.

---

## Stack Tecnológico
* **Frontend:** Next.js (App Router) + React + TypeScript
* **Estilos / UI:** Tailwind CSS
* **Backend:** Next.js Route Handlers / Server Actions (Node.js)
* **Base de Datos & Auth:** PostgreSQL (Supabase) + Supabase Auth
* **Despliegue:** Vercel (Aplicación) + Supabase (Base de datos)
* **Control de Versiones:** Git + GitHub

---

## Estructura del Repositorio
* [`/docs`](./docs): Documentación técnica e informes del proyecto.
  * **Análisis**
    * [`Propuesta_Proyecto.md`](./docs/Propuesta_Proyecto.md): Problema, actores, stack y alcance.
    * [`Requerimientos.md`](./docs/Requerimientos.md): Requerimientos funcionales (RF-01 a RF-18) y no funcionales (RNF-01 a RNF-09).
    * [`CASOS_DE_USO.md`](./docs/CASOS_DE_USO.md): Actores, diagrama y especificación de casos de uso.
    * [`REGLAS_NEGOCIO.md`](./docs/REGLAS_NEGOCIO.md): Catálogo de reglas de negocio (RN-01 a RN-28).
    * [`TRAZABILIDAD.md`](./docs/TRAZABILIDAD.md): Matriz RF → CU → RN → módulo → tabla → código.
  * **Diseño**
    * [`ARQUITECTURA.md`](./docs/ARQUITECTURA.md): Capas, seguridad por rol, despliegue y decisiones de arquitectura.
    * [`MODULOS.md`](./docs/MODULOS.md): Módulos del sistema, estado y mapeo a carpetas.
    * [`DIAGRAMAS.md`](./docs/DIAGRAMAS.md): Diagrama de clases, de secuencia y de actividades.
    * [`ESQUEMA_BD.md`](./docs/ESQUEMA_BD.md): Diagrama Entidad-Relación.
    * [`explicacion de relaciones.md`](./docs/explicacion%20de%20relaciones.md): Detalle de tablas y relaciones.
    * [`script_sql.md`](./docs/script_sql.md): Script de creación de la base.
  * **Desarrollo**
    * [`USUARIOS_ADMIN.md`](./docs/USUARIOS_ADMIN.md): Cómo crear tu usuario admin para desarrollo.
* `/src`: Código fuente de la aplicación (Next.js App Router).
* `/supabase`: Migraciones de la base de datos (`migrations/`) y datos de prueba (`seed.sql`).

---

## Cómo correr el proyecto

1. Instalar dependencias:
   ```bash
   npm install
   ```
2. Copiar `.env.example` como `.env.local` y completar la URL y la publishable key del proyecto de Supabase (Project Settings → API Keys).
3. Levantar el servidor de desarrollo:
   ```bash
   npm run dev
   ```
   Abrir [http://localhost:3000](http://localhost:3000) e iniciar sesión con tu usuario admin (ver [`docs/USUARIOS_ADMIN.md`](./docs/USUARIOS_ADMIN.md)). El administrador entra al Dashboard con los indicadores; cada rol ve solo las secciones que le corresponden.

**Base de datos:** el esquema está en `supabase/migrations/` y los datos de prueba en `supabase/seed.sql`. Cualquier cambio a las tablas se hace con una migración nueva, avisando al grupo.

---

## Estado de Entregas y Cronograma
- [x] **1.ª Entrega (30/08):** Propuesta de proyecto, stack tecnológico y repositorio inicial.
- [x] **2.ª Entrega (27/09):** Esquema de base de datos y listado de módulos aprobados (Regularidad).
- [ ] **Entrega Final (14/11):** Repositorio completo, servicio en la nube activo, informe y video explicativo.

## Verificación de calidad

Comandos de comprobación local:

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
```

Resultado registrado el 30/12/2026:

- TypeScript: sin errores.
- ESLint: sin errores.
- Vitest: 303 pruebas aprobadas en 14 archivos.
- Commit de referencia: e256d60.

Las pruebas cubren permisos, socios, cobros, atomicidad,
idempotencia, morosidad, ingreso, métricas y navegación.

## Mejoras de la versión integrada

- Diseño visual consistente y adaptable.
- Mejoras de contraste y navegación por teclado.
- Etiquetas y mensajes accesibles.
- Búsqueda de socios mejorada.
- Validación y consistencia de cobros.
- Prevención de duplicaciones por reintentos.
- Estados efectivos de membresías.
- Control de ingreso multisede mediante DNI.
- Suspensión de socios restringida al Administrador, también en la base de datos.

## Estado del despliegue

La versión integrada está en la rama `main` y publicada en Vercel:
[gestion-gimnasios-utn.vercel.app](https://gestion-gimnasios-utn.vercel.app).

Las migraciones de la integración se aplicaron y verificaron en Supabase
el 28/12/2026. La migración `20261230120000_solo_admin_suspende.sql`
se aplicó el 30/12/2026.

Se realizaron respaldos parciales de datos y estructuras.
Las pruebas SQL utilizaron transacciones con ROLLBACK.

Resultados de la verificación del 28/12/2026:

- 15 verificaciones funcionales SQL aprobadas.
- 13 verificaciones de seguridad SQL aprobadas.
- SEG-08 no ejecutada.
- Corrección de navegación validada manualmente.
- Registros temporales de prueba: 0.

Pendientes:

1. Publicar el video explicativo.
2. Completar la validación con usuarios.
3. Confirmar el alcance de RF-13 (QR).

No ejecutar los datos de prueba sobre la base compartida.
