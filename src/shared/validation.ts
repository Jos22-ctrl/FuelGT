import { z } from 'zod';

/**
 * Validaciones Zod compartidas entre API REST y formularios cliente.
 * Nota: Los valores de precio se validan estrictamente en rangos realistas
 * de Guatemala (GTQ por galón entre Q1 y Q199.99) antes de normalización.
 */

export const safeUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'La URL debe usar protocolo http o https válido.' }
  );

export const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener formato AAAA-MM-DD.')
  .refine((val) => {
    const d = new Date(`${val}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return false;
    // Rechazar fechas absurdas o demasiado lejanas en el futuro
    const now = new Date();
    const maxFuture = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);
    return d.getUTCFullYear() >= 2000 && d <= maxFuture;
  }, 'Fecha fuera del rango permitido (2000 hasta hoy).');

export const fuelCodeSchema = z.enum(['superior', 'regular', 'diesel']);

export const serviceModalitySchema = z.enum([
  'self_service',
  'full_service',
  'unspecified',
]);

export const officialPriceKindSchema = z.enum([
  'published',
  'reference',
  'monitored',
  'minimum',
]);

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(200).default(25),
});

export const priceUnitSchema = z.enum([
  'GTQ/galón',
  'GTQ/litro',
]);

export const stationBaseSchema = z.object({
  commercial_name: z.string().trim().min(2, 'Nombre requerido').max(140),
  brand_id: z.string().trim().min(1, 'Selecciona una marca'),
  department_id: z.string().trim().min(1, 'Selecciona un departamento'),
  municipality_id: z.string().trim().min(1, 'Selecciona un municipio'),
  address: z.string().trim().max(300).optional().nullable(),
  latitude: z
    .number()
    .min(13.5, 'Latitud fuera de Guatemala (13.5 a 18.0)')
    .max(18.0, 'Latitud fuera de Guatemala (13.5 a 18.0)')
    .optional()
    .nullable(),
  longitude: z
    .number()
    .min(-92.5, 'Longitud fuera de Guatemala (-92.5 a -88.0)')
    .max(-88.0, 'Longitud fuera de Guatemala (-92.5 a -88.0)')
    .optional()
    .nullable(),
  coordinates_verified: z.boolean().default(false),
  source_notes: z.string().trim().max(400).optional().nullable(),
});

export const createStationSchema = stationBaseSchema.refine(
  (data) => (data.latitude == null) === (data.longitude == null),
  {
    message: 'Debes indicar tanto latitud como longitud, o dejar ambas vacías.',
    path: ['latitude'],
  }
);

export const updateStationSchema = stationBaseSchema.partial().extend({
  is_active: z.boolean().optional(),
});

export const createOfficialPriceManualSchema = z.object({
  fuel_code: fuelCodeSchema,
  department_id: z.string().trim().min(1).optional().nullable(),
  municipality_id: z.string().trim().min(1).optional().nullable(),
  price_kind: officialPriceKindSchema.default('reference'),
  service_modality: serviceModalitySchema.default('unspecified'),
  original_price: z.coerce
    .number()
    .positive('El precio debe ser mayor a 0')
    .max(500, 'Valor fuera de rango razonable'),
  original_unit: priceUnitSchema.default('GTQ/galón'),
  observed_at: isoDateSchema,
  published_at: z.string().trim().optional().nullable(),
  data_source_id: z.string().trim().min(1, 'Fuente requerida'),
  source_url: safeUrlSchema.optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const createStationPriceManualSchema = z.object({
  station_id: z.string().trim().min(1, 'Selecciona una estación'),
  fuel_code: fuelCodeSchema,
  service_modality: serviceModalitySchema.default('unspecified'),
  original_price: z.coerce
    .number()
    .positive('El precio debe ser mayor a 0')
    .max(500, 'Valor fuera de rango razonable'),
  original_unit: priceUnitSchema.default('GTQ/galón'),
  observed_at: isoDateSchema,
  notes: z.string().trim().max(500).optional().nullable(),
});

export const createPriceReportSchema = z
  .object({
    station_id: z.string().trim().optional().nullable(),
    proposed_station_name: z.string().trim().max(140).optional().nullable(),
    proposed_brand_id: z.string().trim().optional().nullable(),
    department_id: z.string().trim().min(1, 'Selecciona un departamento'),
    municipality_id: z.string().trim().min(1, 'Selecciona un municipio'),
    fuel_code: fuelCodeSchema,
    service_modality: serviceModalitySchema.default('unspecified'),
    original_price: z.coerce
      .number()
      .positive('El precio debe ser mayor a 0')
      .max(500, 'Valor fuera de rango razonable'),
    original_unit: priceUnitSchema.default('GTQ/galón'),
    observed_at: isoDateSchema,
    evidence_url: safeUrlSchema.optional().nullable(),
    notes: z.string().trim().max(500).optional().nullable(),
  })
  .refine(
    (data) => Boolean(data.station_id) || Boolean(data.proposed_station_name?.trim()),
    {
      message: 'Selecciona una estación existente o indica el nombre comercial observado.',
      path: ['station_id'],
    }
  );

export const reviewReportSchema = z.object({
  decision: z.enum(['under_review', 'approved', 'rejected']),
  review_notes: z.string().trim().max(500).optional().nullable(),
  create_station_if_missing: z.boolean().optional(),
  station_address: z.string().trim().max(300).optional().nullable(),
});

export const authRegisterSchema = z.object({
  email: z.string().trim().email('Correo electrónico inválido').max(255),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').max(128),
  full_name: z.string().trim().min(2, 'Nombre completo requerido').max(120),
  organization: z.string().trim().max(120).optional().nullable(),
});

export const authLoginSchema = z.object({
  email: z.string().trim().email('Correo electrónico inválido'),
  password: z.string().min(1, 'Contraseña requerida'),
});

export const adminBootstrapSchema = z.object({
  email: z.string().trim().email('Correo electrónico inválido').max(255),
  password: z.string().min(10, 'La clave de administrador debe tener al menos 10 caracteres').max(128),
  full_name: z.string().trim().min(2, 'Nombre requerido').max(120),
});

export const updateUserAccessSchema = z.object({
  is_authorized_collaborator: z.boolean().optional(),
  grant_admin: z.boolean().optional(),
});

export const createDataSourceSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(60)
    .regex(/^[a-z0-9_]+$/, 'Usa solo minúsculas, números y guion bajo.'),
  name: z.string().trim().min(3).max(160),
  institution: z.string().trim().min(2).max(160),
  kind: z.enum(['mem', 'external', 'manual']),
  source_url: safeUrlSchema.optional().nullable(),
  supported_formats: z.array(z.enum(['csv', 'excel', 'pdf', 'api', 'manual'])).min(1),
  automation_status: z.enum(['automated', 'semi_automated', 'manual_only', 'unavailable']),
  limitations: z.string().trim().max(600).optional().nullable(),
});

export const textImportSchema = z.object({
  content: z.string().min(5, 'El contenido está vacío').max(2_000_000),
  format: z.enum(['csv']).default('csv'),
  target: z.enum(['official_prices', 'station_prices']).default('official_prices'),
  data_source_id: z.string().trim().min(1, 'Fuente requerida'),
  source_url: safeUrlSchema.optional().nullable(),
  published_at: z.string().trim().optional().nullable(),
  file_name: z.string().trim().max(255).optional().nullable(),
});

export const createCommunityVoteSchema = z
  .object({
    fuel_code: fuelCodeSchema,
    agrees_with_mem: z.boolean().optional(),
    price_gtq_gallon: z
      .number()
      .finite('Precio inválido')
      .min(5, 'El precio mínimo permitido es Q5.00')
      .max(150, 'El precio máximo permitido es Q150.00')
      .optional(),
  })
  .refine(
    (data) => Boolean(data.agrees_with_mem) || typeof data.price_gtq_gallon === 'number',
    {
      message: 'Confirma el precio del MEM o ingresa el precio que pagaste.',
      path: ['price_gtq_gallon'],
    }
  );
