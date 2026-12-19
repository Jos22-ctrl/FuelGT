# FuelGT — Plataforma de Monitoreo y Comparación de Precios de Combustibles de Guatemala

**Información clara, precios transparentes y combustible bajo control.**

FuelGT es una aplicación web independiente diseñada para centralizar, consultar, comparar y monitorear los precios de combustibles (**gasolina superior, gasolina regular y diésel**) en Guatemala, iniciando en el departamento de **Jutiapa** (17 municipios oficiales INE `2201–2217`) y preparada a nivel de base de datos para escalar a los **22 departamentos** del país.

> **Compromiso de integridad de datos**: FuelGT **no incluye estaciones, direcciones, coordenadas ni precios ficticios**. En el arranque inicial solo se cargan los catálogos territoriales verificados del INE, los 3 tipos de combustible, las marcas del mercado guatemalteco y el registro de fuentes institucionales.

---

## 1. Arquitectura y Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query, Recharts y Leaflet + OpenStreetMap (sin claves de pago).
- **API REST versionada**: Express (`/api/v1/*`) compatible con desarrollo local (`server.ts`) y despliegue en **Vercel Functions** (`api/index.ts` + `vercel.json`).
- **Validación**: Zod compartido entre cliente y servidor.
- **Base de datos y seguridad**: Migraciones SQL versionadas para **Supabase / PostgreSQL**, Row Level Security (RLS), Supabase Auth y Supabase Storage (`supabase/migrations/`).
- **Data Engine** (`src/data-engine/`):
  - `sources/`: `mem/`, `external/`, `manual/`.
  - `parsers/`: CSV (`papaparse`), Excel (`xlsx` / SheetJS) y PDF (`unpdf`).
  - `normalizers/`: combustibles, modalidades, alias de municipios (ej. *Quezada/Quesada*) y conversión litro ↔ galón preservando la unidad original.
  - `validators/`: rango de precios (Q5–Q150/gal), fechas (`AAAA-MM-DD` / `DD/MM/AAAA`), resolución territorial INE y deduplicación determinística SHA-256.
  - `pipeline/`: extracción → normalización → validación → persistencia con reintentos y tolerancia a fallos parciales.

---

## 2. Estructura de Base de Datos (Supabase)

Ejecuta las migraciones en orden desde el SQL Editor de tu proyecto en Supabase o mediante Supabase CLI:

1. `supabase/migrations/0001_initial_schema.sql` — 13 tablas (`departments`, `municipalities`, `brands`, `fuel_types`, `profiles`, `user_roles`, `stations`, `data_sources`, `import_jobs`, `official_prices`, `station_prices`, `price_reports`, `audit_logs`), claves foráneas, restricciones, índices y triggers `updated_at`.
2. `supabase/migrations/0002_rls_policies.sql` — Políticas RLS de menor privilegio y bloqueo estricto de auto-aprobación (`reviewed_by <> reporter_id`), más bucket privado `report-evidence`.
3. `supabase/migrations/0003_seed_catalogs.sql` — Los 22 departamentos INE, los 17 municipios de Jutiapa, marcas habituales, combustibles y fuentes registradas (MEM DGH).

---

## 3. Fuentes Oficiales y Limitaciones Actuales

- **Ministerio de Energía y Minas de Guatemala (MEM — DGH)**: publica tablas periódicas en su portal institucional (`https://www.mem.gob.gt`) en formato PDF/Excel. No se identificó una API REST pública verificada, por lo que FuelGT **no realiza scraping indiscriminado** ni inventa endpoints.
- **Mecanismo implementado**: descarga legítima de los documentos oficiales y carga controlada desde **Administración → Data Engine** (archivos `.csv`, `.xlsx`, `.xls`, `.pdf` o pegado directo de CSV) o registro manual verificado.

---

## 4. Variables de Entorno

Copia `.env.example` a `.env` (o configúralas en Vercel / AI Studio Secrets):

| Variable | Alcance | Descripción |
| :--- | :--- | :--- |
| `APP_URL` | Servidor | URL pública permitida en CORS |
| `VITE_SUPABASE_URL` | Navegador | URL pública de tu proyecto Supabase |
| `VITE_SUPABASE_ANON_KEY` | Navegador | Clave pública anon de Supabase (protegida por RLS) |
| `SUPABASE_URL` | Servidor | URL de Supabase para validación de JWT y acceso administrativo |
| `SUPABASE_SERVICE_ROLE_KEY` | Servidor | Clave privada service_role (**nunca usar prefijo `VITE_`**) |
| `ADMIN_BOOTSTRAP_PASSCODE` | Servidor | Opcional: clave inicial para acceso administrativo en modo local |
| `OFFICIAL_OUTDATED_DAYS` | Servidor | Días antes de marcar precios oficiales como `OUTDATED` (defecto `10`) |
| `PRICE_OUTDATED_DAYS` | Servidor | Días antes de marcar precios de estaciones como `OUTDATED` (defecto `14`) |

> **Modo local sin Supabase**: Si las variables `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` aún no están definidas, la aplicación informa claramente que opera en modo local con almacenamiento en `.fuelgt-local/store.json`, contraseñas cifradas con `scrypt` y tokens Bearer firmados en memoria. La primera vez puedes crear la cuenta administrativa en `/admin` (el formulario se bloquea automáticamente después de usarse).

---

## 5. Endpoints REST (`/api/v1`)

- `GET /api/v1/status` — Estado de persistencia, conteos y fechas reales de actualización.
- `GET /api/v1/catalogs` — Combustibles, marcas, departamentos, municipios y fuentes.
- `GET /api/v1/locations/departments` — 22 departamentos INE.
- `GET /api/v1/locations/municipalities?department_id=...` — Municipios del departamento.
- `GET /api/v1/prices/latest` — Resumen por combustible separando referencia oficial y mínimo de estaciones.
- `GET /api/v1/prices/official` — Precios oficiales paginados y filtrables.
- `GET /api/v1/prices/stations` — Precios individuales de estaciones paginados y filtrables.
- `GET /api/v1/prices/history` — Historial inmutable (`kind=official|station`).
- `GET /api/v1/stations` y `GET /api/v1/stations/:id` — Directorio e historial por estación.
- `GET /api/v1/statistics` — Series históricas, tendencias y comparación municipal.
- `POST /api/v1/reports` y `GET /api/v1/reports/mine` — Reportes comunitarios (requiere colaborador autorizado).
- `POST /api/v1/admin/reports/:id/review` — Revisión administrativa (bloquea auto-aprobación).
- `POST /api/v1/admin/imports/file`, `POST /api/v1/admin/imports/text`, `GET /api/v1/admin/imports` — Data Engine.
- `POST /api/v1/admin/stations`, `PATCH /api/v1/admin/stations/:id` — Gestión de estaciones.
- `POST /api/v1/admin/prices/official`, `POST /api/v1/admin/prices/station` — Registro manual.
- `GET /api/v1/admin/users`, `PATCH /api/v1/admin/users/:id` — Autorización de colaboradores.
- `GET /api/v1/admin/audit-logs` — Registro inmutable de auditoría.

---

## 6. Ejecución Local y Despliegue en Vercel

```bash
npm install
npm run dev      # Servidor Express + Vite en http://localhost:3000
npm run lint     # Verificación de tipos TypeScript
npm run build    # Compilación de producción en dist/
```

Para desplegar en **Vercel**:
1. Conecta el repositorio en Vercel.
2. Configura las variables de entorno listadas en la sección 4.
3. Vercel usará automáticamente `vercel.json` para servir la SPA y enrutar `/api/v1/*` hacia `api/index.ts`.

---

## 7. Próximas Fases

- **Fase 2–3 en Supabase productivo**: conectar credenciales reales y ejecutar migraciones en PostgreSQL, además de lectura/escritura directa con RLS desde `src/server/supabase.ts` cuando `SUPABASE_URL` esté activo.
- **Fase 5–6**: ampliar el catálogo municipal a los 21 departamentos restantes con coordenadas oficiales IGN/INE, pruebas automatizadas de integración y carga de evidencias en Supabase Storage.
