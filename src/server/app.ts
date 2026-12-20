import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { executeDataEnginePipeline } from '../data-engine/pipeline/persistence.ts';
import {
  buildOfficialDedupeHash,
  buildStationDedupeHash,
} from '../data-engine/validators/duplicate-validator.ts';
import { LITER_TO_GALLON_FACTOR } from '../shared/catalogs.ts';
import {
  COMMUNITY_CONSENSUS_MIN_VOTES,
  COMMUNITY_PRICE_TOLERANCE_GTQ,
  COMMUNITY_VOTE_WINDOW_DAYS,
  COMMUNITY_VOTE_WINDOW_MS,
  computeCommunityFuelConsensus,
  validateCommunityPriceAgainstMem,
} from '../shared/community-consensus.ts';
import { pickLatestMemReference } from '../lib/mem-reference.ts';
import type {
  AuthUser,
  CommunityFuelPriceView,
  FuelCode,
  ImportFormat,
  OfficialPriceKind,
  PaginatedResponse,
  ServiceModality,
  StationCommunityPriceResponse,
} from '../shared/types.ts';
import {
  adminBootstrapSchema,
  authLoginSchema,
  authRegisterSchema,
  createCommunityVoteSchema,
  createDataSourceSchema,
  createOfficialPriceManualSchema,
  createPriceReportSchema,
  createStationPriceManualSchema,
  createStationSchema,
  paginationQuerySchema,
  reviewReportSchema,
  textImportSchema,
  updateStationSchema,
  updateUserAccessSchema,
} from '../shared/validation.ts';
import {
  computeAnonymousVoterHash,
  createRateLimiter,
  extractBearerToken,
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './security.ts';
import { computeStatistics } from './statistics.ts';
import {
  OFFICIAL_OUTDATED_DAYS,
  STATION_OUTDATED_DAYS,
  localStore,
} from './store.ts';
import { getSupabaseAdminClient, isSupabaseConfigured } from './supabase.ts';

interface AuthenticatedRequest extends Request {
  authUser?: AuthUser;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB máximo
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = file.originalname.toLowerCase().split('.').pop() || '';
    const allowedExts = ['csv', 'xlsx', 'xls', 'pdf'];
    if (!allowedExts.includes(ext)) {
      return cb(new Error('Formato no permitido. Solo se aceptan archivos CSV, XLSX, XLS o PDF.'));
    }
    cb(null, true);
  },
});

function paginate<T>(items: T[], page: number, pageSize: number): PaginatedResponse<T> {
  const total = items.length;
  const total_pages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, total_pages);
  const start = (safePage - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    total,
    page: safePage,
    page_size: pageSize,
    total_pages,
  };
}

function toGallonPrice(originalPrice: number, originalUnit: string): number {
  const isLiter = originalUnit.toLowerCase().includes('litro');
  const val = isLiter ? originalPrice * LITER_TO_GALLON_FACTOR : originalPrice;
  return Number(val.toFixed(2));
}

function formatZodError(err: z.ZodError): string {
  return err.issues.map((i) => `${i.path.join('.') || 'campo'}: ${i.message}`).join(' · ');
}

function detectFormatFromFilename(fileName: string): ImportFormat | null {
  const ext = fileName.toLowerCase().split('.').pop() || '';
  if (ext === 'csv') return 'csv';
  if (ext === 'xlsx' || ext === 'xls') return 'excel';
  if (ext === 'pdf') return 'pdf';
  return null;
}

type AuthResolution =
  | { status: 'ok'; user: AuthUser }
  | { status: 'unauthorized' }
  | { status: 'unavailable'; message: string };

async function resolveAuthUser(req: Request): Promise<AuthResolution> {
  const token = extractBearerToken(req);
  if (!token) return { status: 'unauthorized' };

  // 1. Si Supabase está configurado, validar el JWT contra Supabase Auth
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      return {
        status: 'unavailable',
        message: 'Supabase no está disponible en este momento en el servidor.',
      };
    }

    try {
      const { data, error } = await supabase.auth.getUser(token);
      if (error) {
        const isTransient =
          error.status === 0 || (typeof error.status === 'number' && error.status >= 500);
        if (isTransient) {
          return {
            status: 'unavailable',
            message: 'No se pudo validar tu sesión con Supabase temporalmente.',
          };
        }
        return { status: 'unauthorized' };
      }
      if (!data.user) return { status: 'unauthorized' };

      const [profileRes, rolesRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', data.user.id).maybeSingle(),
        supabase.from('user_roles').select('role').eq('user_id', data.user.id),
      ]);

      const profile = profileRes.error ? null : profileRes.data;
      const roles = rolesRes.error
        ? []
        : (rolesRes.data ?? []).map(
            (r: { role: 'public' | 'collaborator' | 'admin' }) => r.role
          );

      return {
        status: 'ok',
        user: {
          id: data.user.id,
          email: data.user.email ?? '',
          full_name:
            profile?.full_name ??
            (typeof data.user.user_metadata?.full_name === 'string'
              ? data.user.user_metadata.full_name
              : data.user.email ?? 'Usuario'),
          organization:
            profile?.organization ??
            (typeof data.user.user_metadata?.organization === 'string'
              ? data.user.user_metadata.organization
              : null),
          roles: roles.length > 0 ? roles : ['collaborator'],
          is_authorized_collaborator: Boolean(profile?.is_authorized_collaborator),
          department_id: profile?.department_id ?? null,
          created_at: profile?.created_at ?? data.user.created_at,
        },
      };
    } catch {
      return {
        status: 'unavailable',
        message: 'Error temporal de conexión al validar la sesión con Supabase.',
      };
    }
  }

  // 2. Modo local (sin credenciales Supabase aún): validar token firmado HMAC
  const payload = verifySessionToken(token);
  if (!payload) return { status: 'unauthorized' };
  const user = localStore.findUserById(payload.sub);
  return user
    ? { status: 'ok', user: localStore.toPublicUser(user) }
    : { status: 'unauthorized' };
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const result = await resolveAuthUser(req);
    if (result.status === 'unavailable') {
      return res.status(503).json({
        error: result.message,
        code: 'AUTH_SERVICE_UNAVAILABLE',
      });
    }
    if (result.status !== 'ok') {
      return res.status(401).json({
        error: 'Debes iniciar sesión para realizar esta acción.',
        code: 'UNAUTHORIZED',
      });
    }
    req.authUser = result.user;
    return next();
  } catch {
    return res.status(503).json({
      error: 'Error temporal al verificar la sesión. Intenta de nuevo.',
      code: 'AUTH_ERROR',
    });
  }
}

function requireAuthorizedCollaborator(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const user = req.authUser;
  if (!user) {
    return res.status(401).json({ error: 'No autenticado.', code: 'UNAUTHORIZED' });
  }
  const allowed =
    user.roles.includes('admin') ||
    (user.roles.includes('collaborator') && user.is_authorized_collaborator);
  if (!allowed) {
    return res.status(403).json({
      error:
        'Tu cuenta de colaborador aún está pendiente de autorización por un administrador.',
      code: 'COLLABORATOR_NOT_AUTHORIZED',
    });
  }
  return next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const user = req.authUser;
  if (!user) {
    return res.status(401).json({ error: 'No autenticado.', code: 'UNAUTHORIZED' });
  }
  if (!user.roles.includes('admin')) {
    return res.status(403).json({
      error: 'Acceso restringido a administradores de FuelGT.',
      code: 'FORBIDDEN',
    });
  }
  return next();
}

export function createFuelGtApp() {
  const app = express();
  // Confiar en proxy inverso (Vercel / Cloud Run) para IP real en rate-limiting
  app.set('trust proxy', 1);

  // CORS estricto: nunca usar wildcard en rutas autenticadas
  const allowedOrigins = new Set(
    [
      process.env.APP_URL?.trim(),
      process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL.trim()}` : undefined,
      process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
        : undefined,
    ].filter((v): v is string => Boolean(v))
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.has(origin)) return callback(null, true);
        if (/^http:\/\/localhost:\d+$/.test(origin) || /^http:\/\/127\.0\.0\.1:\d+$/.test(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: false,
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  // Cabeceras básicas de seguridad HTTP (compatibles con iframe de AI Studio)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '2mb' }));

  const authLimiter = createRateLimiter(25, 15 * 60 * 1000);
  const reportLimiter = createRateLimiter(30, 15 * 60 * 1000);
  const importLimiter = createRateLimiter(15, 15 * 60 * 1000);
  const communityVoteLimiter = createRateLimiter(20, 15 * 60 * 1000, 'community-votes');

  const buildStationCommunityPrice = (
    stationId: string,
    departmentId: string,
    voterHash: string
  ): StationCommunityPriceResponse => {
    const officialForDept = localStore.getOfficialPrices({ department_id: departmentId });
    const memRef = pickLatestMemReference(officialForDept);
    const nowMs = Date.now();
    const fuelCodes: FuelCode[] = ['superior', 'regular', 'diesel'];

    const fuels = {} as Record<FuelCode, CommunityFuelPriceView>;
    for (const fuelCode of fuelCodes) {
      const memPrice = memRef[fuelCode]?.price_gtq_gallon ?? null;
      const votes = localStore.getCommunityVotes(stationId, fuelCode);
      const consensus = computeCommunityFuelConsensus(fuelCode, votes, {
        memPrice,
        nowMs,
      });

      const myVote = votes.find((v) => {
        if (v.voter_hash !== voterHash) return false;
        const ts = Date.parse(v.updated_at);
        return !Number.isNaN(ts) && nowMs - ts <= COMMUNITY_VOTE_WINDOW_MS;
      });

      fuels[fuelCode] = {
        ...consensus,
        my_vote_price_gtq_gallon: myVote ? myVote.price_gtq_gallon : null,
      };
    }

    return {
      station_id: stationId,
      department_id: departmentId,
      mem_observed_at: memRef.observed_at,
      consensus_min_votes: COMMUNITY_CONSENSUS_MIN_VOTES,
      window_days: COMMUNITY_VOTE_WINDOW_DAYS,
      tolerance_gtq: COMMUNITY_PRICE_TOLERANCE_GTQ,
      fuels,
    };
  };

  const api = express.Router();

  // ---------------------------------------------------------------------------
  // Estado general del sistema (público, transparente sobre conexión Supabase)
  // ---------------------------------------------------------------------------
  api.get('/status', (_req, res) => {
    const supabaseConfigured = isSupabaseConfigured();
    const adminInitialized = supabaseConfigured
      ? true
      : localStore.hasAdmin() || Boolean(process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim());

    const official = localStore.getOfficialPrices();
    const station = localStore.getStationPrices();
    const counts = localStore.getCounts();

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      persistence_mode: supabaseConfigured ? 'supabase' : 'local_preview',
      supabase_configured: supabaseConfigured,
      admin_initialized: adminInitialized,
      requires_admin_bootstrap: !supabaseConfigured && !adminInitialized,
      timezone: 'America/Guatemala',
      currency: 'GTQ',
      outdated_policy_days: {
        official: OFFICIAL_OUTDATED_DAYS,
        station: STATION_OUTDATED_DAYS,
      },
      counts,
      last_official_update: official[0]?.observed_at ?? null,
      last_station_update: station[0]?.observed_at ?? null,
    });
  });

  // ---------------------------------------------------------------------------
  // Catálogos públicos
  // ---------------------------------------------------------------------------
  api.get('/locations/departments', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json({ items: localStore.getDepartments() });
  });

  api.get('/locations/municipalities', (req, res) => {
    const departmentId =
      typeof req.query.department_id === 'string' ? req.query.department_id : undefined;
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json({ items: localStore.getMunicipalities(departmentId) });
  });

  api.get('/catalogs', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=120');
    res.json({
      fuel_types: localStore.getFuelTypes(),
      brands: localStore.getBrands(),
      departments: localStore.getDepartments(),
      municipalities: localStore.getMunicipalities(),
      data_sources: localStore.getDataSources(),
    });
  });

  // ---------------------------------------------------------------------------
  // Autenticación (modo Supabase o modo local seguro con scrypt + Bearer token)
  // ---------------------------------------------------------------------------
  api.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.authUser });
  });

  api.post('/auth/bootstrap-admin', authLimiter, (req, res) => {
    if (isSupabaseConfigured()) {
      return res.status(409).json({
        error: 'Con Supabase activo, asigna el rol admin directamente en public.user_roles.',
        code: 'SUPABASE_MANAGED_AUTH',
      });
    }
    if (process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim()) {
      return res.status(409).json({
        error: 'El acceso administrativo está gestionado mediante variable de entorno del servidor.',
        code: 'ENV_MANAGED_ADMIN',
      });
    }
    if (localStore.hasAdmin()) {
      return res.status(409).json({
        error: 'La cuenta administrativa inicial ya fue reclamada.',
        code: 'ALREADY_INITIALIZED',
      });
    }

    const parsed = adminBootstrapSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error), code: 'VALIDATION_ERROR' });
    }

    try {
      const user = localStore.createUser({
        email: parsed.data.email,
        password_hash: hashPassword(parsed.data.password),
        full_name: parsed.data.full_name,
        organization: 'Administración FuelGT',
        roles: ['admin', 'collaborator'],
        is_authorized_collaborator: true,
      });

      localStore.appendAuditLog({
        actor_id: user.id,
        actor_email: user.email,
        action: 'admin_bootstrap_claimed',
        entity_type: 'profiles',
        entity_id: user.id,
        metadata: { email: user.email },
      });

      const token = signSessionToken(user.id, user.email);
      return res.status(201).json({ token, user });
    } catch (err) {
      return res.status(409).json({
        error: err instanceof Error ? err.message : 'No se pudo inicializar la cuenta.',
        code: 'BOOTSTRAP_ERROR',
      });
    }
  });

  api.post('/auth/register', authLimiter, async (req, res) => {
    const parsed = authRegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error), code: 'VALIDATION_ERROR' });
    }

    // Con Supabase activo: crear usuario auto-confirmado (sin requerir confirmación de correo por ahora)
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdminClient();
      if (!supabase) {
        return res.status(503).json({
          error: 'Supabase no está disponible en el servidor.',
          code: 'SUPABASE_UNAVAILABLE',
        });
      }

      try {
        const { data, error } = await supabase.auth.admin.createUser({
          email: parsed.data.email.trim().toLowerCase(),
          password: parsed.data.password,
          email_confirm: true,
          user_metadata: {
            full_name: parsed.data.full_name.trim(),
            organization: parsed.data.organization?.trim() || null,
          },
        });

        if (error || !data.user) {
          const msg = error?.message || 'No se pudo registrar la cuenta.';
          const isDuplicate = /already|exists|registered/i.test(msg);
          return res.status(isDuplicate ? 409 : 400).json({
            error: isDuplicate
              ? 'Ya existe una cuenta registrada con este correo electrónico.'
              : msg,
            code: isDuplicate ? 'EMAIL_EXISTS' : 'REGISTER_ERROR',
          });
        }

        // Asegurar perfil básico y rol collaborator (nunca admin ni pre-autorizado para reportes)
        await supabase.from('profiles').upsert(
          {
            id: data.user.id,
            full_name: parsed.data.full_name.trim(),
            organization: parsed.data.organization?.trim() || null,
            is_authorized_collaborator: false,
          },
          { onConflict: 'id' }
        );
        await supabase.from('user_roles').upsert(
          { user_id: data.user.id, role: 'collaborator' },
          { onConflict: 'user_id,role', ignoreDuplicates: true }
        );

        return res.status(201).json({
          mode: 'supabase',
          email_confirmed: true,
          user: {
            id: data.user.id,
            email: data.user.email ?? parsed.data.email.trim().toLowerCase(),
            full_name: parsed.data.full_name.trim(),
            organization: parsed.data.organization?.trim() || null,
            roles: ['collaborator'],
            is_authorized_collaborator: false,
            department_id: null,
            created_at: data.user.created_at,
          },
        });
      } catch {
        return res.status(503).json({
          error: 'No se pudo completar el registro con Supabase temporalmente. Intenta de nuevo.',
          code: 'SUPABASE_REGISTER_ERROR',
        });
      }
    }

    try {
      const user = localStore.createUser({
        email: parsed.data.email,
        password_hash: hashPassword(parsed.data.password),
        full_name: parsed.data.full_name,
        organization: parsed.data.organization ?? null,
        roles: ['collaborator'],
        // Todo colaborador requiere autorización explícita de un administrador
        is_authorized_collaborator: false,
      });
      const token = signSessionToken(user.id, user.email);
      return res.status(201).json({ token, user });
    } catch (err) {
      return res.status(409).json({
        error: err instanceof Error ? err.message : 'No se pudo registrar la cuenta.',
        code: 'REGISTER_ERROR',
      });
    }
  });

  api.post('/auth/login', authLimiter, (req, res) => {
    if (isSupabaseConfigured()) {
      return res.status(400).json({
        error: 'Usa Supabase Auth desde el cliente para iniciar sesión.',
        code: 'USE_SUPABASE_AUTH',
      });
    }
    const parsed = authLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error), code: 'VALIDATION_ERROR' });
    }

    // Permitir acceso admin via variable de entorno ADMIN_BOOTSTRAP_PASSCODE si está definida
    const envPasscode = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();
    const record = localStore.findUserByEmail(parsed.data.email);

    if (!record) {
      if (envPasscode && parsed.data.password === envPasscode) {
        const adminUser = localStore.createUser({
          email: parsed.data.email,
          password_hash: hashPassword(envPasscode),
          full_name: 'Administrador FuelGT',
          organization: 'FuelGT',
          roles: ['admin', 'collaborator'],
          is_authorized_collaborator: true,
        });
        const token = signSessionToken(adminUser.id, adminUser.email);
        return res.json({ token, user: adminUser });
      }
      return res.status(401).json({
        error: 'Credenciales inválidas.',
        code: 'INVALID_CREDENTIALS',
      });
    }

    const passwordMatches =
      verifyPassword(parsed.data.password, record.password_hash) ||
      Boolean(envPasscode && record.roles.includes('admin') && parsed.data.password === envPasscode);

    if (!passwordMatches) {
      return res.status(401).json({
        error: 'Credenciales inválidas.',
        code: 'INVALID_CREDENTIALS',
      });
    }

    const user = localStore.toPublicUser(record);
    const token = signSessionToken(user.id, user.email);
    return res.json({ token, user });
  });

  // ---------------------------------------------------------------------------
  // Precios (separación estricta entre precios OFICIALES e INDIVIDUALES)
  // ---------------------------------------------------------------------------
  api.get('/prices/latest', (req, res) => {
    const department_id =
      typeof req.query.department_id === 'string' && req.query.department_id
        ? req.query.department_id
        : 'dep-22';
    const municipality_id =
      typeof req.query.municipality_id === 'string' && req.query.municipality_id
        ? req.query.municipality_id
        : undefined;
    const service_modality =
      typeof req.query.service_modality === 'string' &&
      ['self_service', 'full_service', 'unspecified'].includes(req.query.service_modality)
        ? (req.query.service_modality as ServiceModality)
        : undefined;

    let official = localStore.getOfficialPrices({
      department_id,
      municipality_id,
      service_modality,
    });
    // Si el departamento aún no tiene histórico de esa modalidad (ej. autoservicio Jutiapa),
    // informar explícitamente con los registros departamentales disponibles sin mezclar otros departamentos.
    let used_fallback_modality = false;
    if (official.length === 0 && service_modality) {
      official = localStore.getOfficialPrices({ department_id, municipality_id });
      used_fallback_modality = official.length > 0;
    }

    const station = localStore.getStationPrices({ department_id, municipality_id });
    const stats = computeStatistics({
      department_id,
      municipality_id: municipality_id ?? null,
      officialPrices: official,
      stationPrices: station,
      municipalities: localStore.getMunicipalities(department_id),
      stations: localStore.getStations({ department_id, municipality_id }),
    });

    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json({
      department_id,
      municipality_id: municipality_id ?? null,
      service_modality: service_modality ?? null,
      used_fallback_modality,
      last_official_update: official[0]?.observed_at ?? null,
      last_station_update: station[0]?.observed_at ?? null,
      fuel_summary: stats.fuel_summary,
    });
  });

  api.get('/prices/official', (req, res) => {
    const p = paginationQuerySchema.safeParse(req.query);
    if (!p.success) {
      return res.status(400).json({ error: formatZodError(p.error), code: 'VALIDATION_ERROR' });
    }

    const department_id =
      typeof req.query.department_id === 'string' && req.query.department_id
        ? req.query.department_id
        : undefined;
    const municipality_id =
      typeof req.query.municipality_id === 'string' && req.query.municipality_id
        ? req.query.municipality_id
        : undefined;
    const fuel_code =
      typeof req.query.fuel_code === 'string' && ['superior', 'regular', 'diesel'].includes(req.query.fuel_code)
        ? (req.query.fuel_code as FuelCode)
        : undefined;
    const price_kind =
      typeof req.query.price_kind === 'string' &&
      ['published', 'reference', 'monitored', 'minimum'].includes(req.query.price_kind)
        ? (req.query.price_kind as OfficialPriceKind)
        : undefined;
    const service_modality =
      typeof req.query.service_modality === 'string' &&
      ['self_service', 'full_service', 'unspecified'].includes(req.query.service_modality)
        ? (req.query.service_modality as ServiceModality)
        : undefined;
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'date_desc';

    const items = localStore.getOfficialPrices({
      department_id,
      municipality_id,
      fuel_code,
      price_kind,
      service_modality,
    });

    if (sort === 'price_asc') items.sort((a, b) => a.price_gtq_gallon - b.price_gtq_gallon);
    if (sort === 'price_desc') items.sort((a, b) => b.price_gtq_gallon - a.price_gtq_gallon);
    if (sort === 'date_asc') items.sort((a, b) => a.observed_at.localeCompare(b.observed_at));

    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json(paginate(items, p.data.page, p.data.page_size));
  });

  api.get('/prices/stations', (req, res) => {
    const p = paginationQuerySchema.safeParse(req.query);
    if (!p.success) {
      return res.status(400).json({ error: formatZodError(p.error), code: 'VALIDATION_ERROR' });
    }

    const department_id =
      typeof req.query.department_id === 'string' && req.query.department_id
        ? req.query.department_id
        : undefined;
    const municipality_id =
      typeof req.query.municipality_id === 'string' && req.query.municipality_id
        ? req.query.municipality_id
        : undefined;
    const brand_id =
      typeof req.query.brand_id === 'string' && req.query.brand_id ? req.query.brand_id : undefined;
    const fuel_code =
      typeof req.query.fuel_code === 'string' && ['superior', 'regular', 'diesel'].includes(req.query.fuel_code)
        ? (req.query.fuel_code as FuelCode)
        : undefined;
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'price_asc';

    const items = localStore.getStationPrices({
      department_id,
      municipality_id,
      brand_id,
      fuel_code,
    });

    if (sort === 'price_asc') items.sort((a, b) => a.price_gtq_gallon - b.price_gtq_gallon);
    if (sort === 'price_desc') items.sort((a, b) => b.price_gtq_gallon - a.price_gtq_gallon);
    if (sort === 'date_desc') items.sort((a, b) => b.observed_at.localeCompare(a.observed_at));

    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json(paginate(items, p.data.page, p.data.page_size));
  });

  api.get('/prices/history', (req, res) => {
    const p = paginationQuerySchema.safeParse(req.query);
    if (!p.success) {
      return res.status(400).json({ error: formatZodError(p.error), code: 'VALIDATION_ERROR' });
    }

    const kind = req.query.kind === 'station' ? 'station' : 'official';
    const department_id =
      typeof req.query.department_id === 'string' && req.query.department_id
        ? req.query.department_id
        : undefined;
    const municipality_id =
      typeof req.query.municipality_id === 'string' && req.query.municipality_id
        ? req.query.municipality_id
        : undefined;
    const fuel_code =
      typeof req.query.fuel_code === 'string' && ['superior', 'regular', 'diesel'].includes(req.query.fuel_code)
        ? (req.query.fuel_code as FuelCode)
        : undefined;
    const from_date =
      typeof req.query.from_date === 'string' && req.query.from_date
        ? req.query.from_date
        : undefined;
    const to_date =
      typeof req.query.to_date === 'string' && req.query.to_date ? req.query.to_date : undefined;

    res.setHeader('Cache-Control', 'public, max-age=60');
    if (kind === 'station') {
      const items = localStore.getStationPrices({
        department_id,
        municipality_id,
        fuel_code,
        from_date,
        to_date,
      });
      return res.json({ kind, ...paginate(items, p.data.page, p.data.page_size) });
    }

    const items = localStore.getOfficialPrices({
      department_id,
      municipality_id,
      fuel_code,
      from_date,
      to_date,
    });
    return res.json({ kind, ...paginate(items, p.data.page, p.data.page_size) });
  });

  // ---------------------------------------------------------------------------
  // Estaciones
  // ---------------------------------------------------------------------------
  api.get('/stations', (req, res) => {
    const p = paginationQuerySchema.safeParse(req.query);
    if (!p.success) {
      return res.status(400).json({ error: formatZodError(p.error), code: 'VALIDATION_ERROR' });
    }

    const items = localStore.getStations({
      department_id:
        typeof req.query.department_id === 'string' && req.query.department_id
          ? req.query.department_id
          : undefined,
      municipality_id:
        typeof req.query.municipality_id === 'string' && req.query.municipality_id
          ? req.query.municipality_id
          : undefined,
      brand_id:
        typeof req.query.brand_id === 'string' && req.query.brand_id
          ? req.query.brand_id
          : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
    });

    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json(paginate(items, p.data.page, p.data.page_size));
  });

  api.get('/stations/:id', (req, res) => {
    const station = localStore.getStationById(req.params.id);
    if (!station) {
      return res.status(404).json({ error: 'Estación no encontrada.', code: 'NOT_FOUND' });
    }
    const history = localStore.getStationPrices({ station_id: station.id });
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json({ station, history });
  });

  // Precio comunitario anónimo (sin registro, HMAC diario de IP + user-agent)
  api.get('/stations/:id/community-price', (req, res) => {
    const station = localStore.getStationById(req.params.id);
    if (!station) {
      return res.status(404).json({ error: 'Estación no encontrada.', code: 'NOT_FOUND' });
    }
    const voterHash = computeAnonymousVoterHash(req);
    const payload = buildStationCommunityPrice(station.id, station.department_id, voterHash);
    res.setHeader('Cache-Control', 'no-store');
    return res.json(payload);
  });

  api.post('/stations/:id/community-votes', communityVoteLimiter, (req, res) => {
    const station = localStore.getStationById(req.params.id);
    if (!station) {
      return res.status(404).json({ error: 'Estación no encontrada.', code: 'NOT_FOUND' });
    }

    const parsed = createCommunityVoteSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error), code: 'VALIDATION_ERROR' });
    }

    const officialForDept = localStore.getOfficialPrices({ department_id: station.department_id });
    const memRef = pickLatestMemReference(officialForDept);
    const memPrice = memRef[parsed.data.fuel_code]?.price_gtq_gallon ?? null;

    let rawPrice: number;
    const agreesWithMem = Boolean(parsed.data.agrees_with_mem);
    if (agreesWithMem) {
      if (memPrice === null) {
        return res.status(400).json({
          error: 'No hay precio de referencia del MEM disponible para este combustible.',
          code: 'MEM_REFERENCE_MISSING',
        });
      }
      rawPrice = memPrice;
    } else {
      rawPrice = parsed.data.price_gtq_gallon!;
    }

    const checked = validateCommunityPriceAgainstMem(rawPrice, memPrice);
    if (!checked.ok) {
      return res.status(400).json({
        error: checked.error,
        code: checked.code,
      });
    }

    const voterHash = computeAnonymousVoterHash(req);
    const { replaced } = localStore.upsertCommunityVote({
      station_id: station.id,
      fuel_code: parsed.data.fuel_code,
      voter_hash: voterHash,
      price_gtq_gallon: checked.normalizedPrice,
      agrees_with_mem: agreesWithMem,
    });

    const communityPrice = buildStationCommunityPrice(
      station.id,
      station.department_id,
      voterHash
    );

    res.setHeader('Cache-Control', 'no-store');
    return res.status(replaced ? 200 : 201).json({
      replaced,
      vote_price_gtq_gallon: checked.normalizedPrice,
      community_price: communityPrice,
    });
  });

  api.post('/stations', reportLimiter, requireAuth, (req: AuthenticatedRequest, res) => {
    const parsed = createStationSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error), code: 'VALIDATION_ERROR' });
    }

    const isAdmin = req.authUser!.roles.includes('admin');
    const hasCoords = parsed.data.latitude != null && parsed.data.longitude != null;

    const sourceNotes = parsed.data.source_notes
      ? parsed.data.source_notes
      : isAdmin
        ? 'Registrada por administración'
        : `Registrada por ${req.authUser!.email} (pendiente de verificación)`;

    const station = localStore.createStation({
      ...parsed.data,
      coordinates_verified: isAdmin ? Boolean(parsed.data.coordinates_verified && hasCoords) : hasCoords,
      source_notes: sourceNotes,
    });

    localStore.appendAuditLog({
      actor_id: req.authUser!.id,
      actor_email: req.authUser!.email,
      action: isAdmin ? 'station_created' : 'station_created_user',
      entity_type: 'stations',
      entity_id: station.id,
      metadata: {
        commercial_name: station.commercial_name,
        brand_id: station.brand_id,
        municipality_id: station.municipality_id,
        has_coordinates: hasCoords,
      },
    });

    return res.status(201).json({ station });
  });

  // ---------------------------------------------------------------------------
  // Estadísticas
  // ---------------------------------------------------------------------------
  api.get('/statistics', (req, res) => {
    const department_id =
      typeof req.query.department_id === 'string' && req.query.department_id
        ? req.query.department_id
        : 'dep-01';
    const municipality_id =
      typeof req.query.municipality_id === 'string' && req.query.municipality_id
        ? req.query.municipality_id
        : null;
    const service_modality =
      typeof req.query.service_modality === 'string' &&
      ['self_service', 'full_service', 'unspecified'].includes(req.query.service_modality)
        ? (req.query.service_modality as ServiceModality)
        : undefined;
    const from_date =
      typeof req.query.from_date === 'string' && req.query.from_date
        ? req.query.from_date
        : undefined;
    const to_date =
      typeof req.query.to_date === 'string' && req.query.to_date ? req.query.to_date : undefined;

    const officialPrices = localStore.getOfficialPrices({
      department_id,
      municipality_id: municipality_id ?? undefined,
      service_modality,
      from_date,
      to_date,
    });
    const stationPrices = localStore.getStationPrices({
      department_id: department_id === 'all' ? undefined : department_id,
      municipality_id: municipality_id ?? undefined,
      from_date,
      to_date,
    });

    const stats = computeStatistics({
      department_id,
      municipality_id,
      officialPrices,
      stationPrices,
      municipalities:
        department_id === 'all'
          ? localStore.getMunicipalities()
          : localStore.getMunicipalities(department_id),
      stations: localStore.getStations({
        department_id: department_id === 'all' ? undefined : department_id,
      }),
    });

    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json(stats);
  });

  // ---------------------------------------------------------------------------
  // Reportes comunitarios (requiere colaborador autorizado o admin)
  // ---------------------------------------------------------------------------
  api.post(
    '/reports',
    reportLimiter,
    requireAuth,
    requireAuthorizedCollaborator,
    (req: AuthenticatedRequest, res) => {
      const parsed = createPriceReportSchema.safeParse(req.body);
      if (!parsed.success) {
        return res
          .status(400)
          .json({ error: formatZodError(parsed.error), code: 'VALIDATION_ERROR' });
      }

      const fuel = localStore.getFuelByCode(parsed.data.fuel_code);
      if (!fuel) {
        return res.status(400).json({ error: 'Tipo de combustible inválido.', code: 'INVALID_FUEL' });
      }

      if (parsed.data.station_id && !localStore.getStationById(parsed.data.station_id)) {
        return res.status(404).json({ error: 'Estación no encontrada.', code: 'STATION_NOT_FOUND' });
      }

      const price_gtq_gallon = toGallonPrice(
        parsed.data.original_price,
        parsed.data.original_unit
      );
      if (price_gtq_gallon < 5 || price_gtq_gallon > 150) {
        return res.status(400).json({
          error: `Precio equivalente (Q${price_gtq_gallon.toFixed(2)}/gal) fuera de rango permitido.`,
          code: 'PRICE_OUT_OF_RANGE',
        });
      }

      const report = localStore.createReport({
        reporter_id: req.authUser!.id,
        station_id: parsed.data.station_id ?? null,
        proposed_station_name: parsed.data.proposed_station_name ?? null,
        proposed_brand_id: parsed.data.proposed_brand_id ?? null,
        department_id: parsed.data.department_id,
        municipality_id: parsed.data.municipality_id,
        fuel_type_id: fuel.id,
        service_modality: parsed.data.service_modality,
        price_gtq_gallon,
        original_price: parsed.data.original_price,
        original_unit: parsed.data.original_unit,
        observed_at: parsed.data.observed_at,
        evidence_url: parsed.data.evidence_url || null,
        notes: parsed.data.notes || null,
      });

      return res.status(201).json({ report });
    }
  );

  api.get('/reports/mine', requireAuth, (req: AuthenticatedRequest, res) => {
    const p = paginationQuerySchema.safeParse(req.query);
    if (!p.success) {
      return res.status(400).json({ error: formatZodError(p.error), code: 'VALIDATION_ERROR' });
    }
    const items = localStore.getReports({ reporter_id: req.authUser!.id });
    res.json(paginate(items, p.data.page, p.data.page_size));
  });

  // ---------------------------------------------------------------------------
  // Administración (protegido estrictamente por rol ADMIN)
  // ---------------------------------------------------------------------------
  api.get('/admin/reports', requireAuth, requireAdmin, (req, res) => {
    const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;
    const p = paginationQuerySchema.safeParse(req.query);
    if (!p.success) {
      return res.status(400).json({ error: formatZodError(p.error), code: 'VALIDATION_ERROR' });
    }
    const items = localStore.getReports({ status });
    res.json(paginate(items, p.data.page, p.data.page_size));
  });

  api.post('/admin/reports/:id/review', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = reviewReportSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error), code: 'VALIDATION_ERROR' });
    }

    const existing = localStore.getReportRaw(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Reporte no encontrado.', code: 'NOT_FOUND' });
    }

    // Regla estricta: nadie puede aprobar o revisar su propio reporte
    if (existing.reporter_id === req.authUser!.id) {
      return res.status(403).json({
        error: 'No puedes revisar ni aprobar tus propios reportes.',
        code: 'SELF_REVIEW_FORBIDDEN',
      });
    }

    let stationId = existing.station_id;
    if (
      parsed.data.decision === 'approved' &&
      !stationId &&
      parsed.data.create_station_if_missing &&
      existing.proposed_station_name
    ) {
      const createdStation = localStore.createStation({
        commercial_name: existing.proposed_station_name,
        brand_id: existing.proposed_brand_id || 'brand-independiente',
        department_id: existing.department_id,
        municipality_id: existing.municipality_id,
        address: parsed.data.station_address ?? null,
        coordinates_verified: false,
        source_notes: 'Creada a partir de reporte comunitario aprobado.',
      });
      stationId = createdStation.id;
    }

    if (parsed.data.decision === 'approved' && !stationId) {
      return res.status(400).json({
        error:
          'Para aprobar este reporte debes vincular o aprobar la creación de la estación correspondiente.',
        code: 'STATION_REQUIRED_TO_APPROVE',
      });
    }

    const updated = localStore.updateReportReview(existing.id, {
      status: parsed.data.decision,
      reviewed_by: req.authUser!.id,
      review_notes: parsed.data.review_notes ?? null,
      station_id: stationId,
    });

    if (parsed.data.decision === 'approved' && stationId) {
      const fuel = localStore.getFuelTypes().find((f) => f.id === existing.fuel_type_id);
      const dedupe_hash = buildStationDedupeHash({
        station_id: stationId,
        fuel_code: fuel?.code ?? 'superior',
        service_modality: existing.service_modality,
        observed_at: existing.observed_at,
        price_gtq_gallon: existing.price_gtq_gallon,
      });

      localStore.insertStationPrice({
        station_id: stationId,
        fuel_type_id: existing.fuel_type_id,
        service_modality: existing.service_modality,
        price_gtq_gallon: existing.price_gtq_gallon,
        original_price: existing.original_price,
        original_unit: existing.original_unit,
        observed_at: existing.observed_at,
        data_source_id: 'src-community',
        price_report_id: existing.id,
        import_job_id: null,
        verification_state: 'verified',
        dedupe_hash,
        notes: existing.notes,
        created_by: req.authUser!.id,
      });
    }

    localStore.appendAuditLog({
      actor_id: req.authUser!.id,
      actor_email: req.authUser!.email,
      action: `report_${parsed.data.decision}`,
      entity_type: 'price_reports',
      entity_id: existing.id,
      metadata: { decision: parsed.data.decision, station_id: stationId },
    });

    return res.json({ report: updated });
  });

  // Estaciones CRUD (admin)
  api.post('/admin/stations', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = createStationSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error), code: 'VALIDATION_ERROR' });
    }
    const station = localStore.createStation(parsed.data);
    localStore.appendAuditLog({
      actor_id: req.authUser!.id,
      actor_email: req.authUser!.email,
      action: 'station_created',
      entity_type: 'stations',
      entity_id: station.id,
      metadata: { commercial_name: station.commercial_name, municipality_id: station.municipality_id },
    });
    return res.status(201).json({ station });
  });

  api.patch('/admin/stations/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = updateStationSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error), code: 'VALIDATION_ERROR' });
    }
    const updated = localStore.updateStation(req.params.id, parsed.data);
    if (!updated) {
      return res.status(404).json({ error: 'Estación no encontrada.', code: 'NOT_FOUND' });
    }
    localStore.appendAuditLog({
      actor_id: req.authUser!.id,
      actor_email: req.authUser!.email,
      action: 'station_updated',
      entity_type: 'stations',
      entity_id: updated.id,
      metadata: parsed.data as Record<string, unknown>,
    });
    return res.json({ station: updated });
  });

  // Registro manual de precios oficiales e individuales (admin)
  api.post('/admin/prices/official', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = createOfficialPriceManualSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error), code: 'VALIDATION_ERROR' });
    }
    const fuel = localStore.getFuelByCode(parsed.data.fuel_code);
    if (!fuel) return res.status(400).json({ error: 'Combustible inválido.', code: 'INVALID_FUEL' });

    const price_gtq_gallon = toGallonPrice(parsed.data.original_price, parsed.data.original_unit);
    if (price_gtq_gallon < 5 || price_gtq_gallon > 150) {
      return res.status(400).json({
        error: `Precio Q${price_gtq_gallon.toFixed(2)}/gal fuera del rango permitido (Q5–Q150).`,
        code: 'PRICE_OUT_OF_RANGE',
      });
    }

    const dedupe_hash = buildOfficialDedupeHash({
      fuel_code: parsed.data.fuel_code,
      department_id: parsed.data.department_id ?? null,
      municipality_id: parsed.data.municipality_id ?? null,
      price_kind: parsed.data.price_kind,
      service_modality: parsed.data.service_modality,
      observed_at: parsed.data.observed_at,
      data_source_id: parsed.data.data_source_id,
      price_gtq_gallon,
    });

    const result = localStore.insertOfficialPrice({
      fuel_type_id: fuel.id,
      department_id: parsed.data.department_id ?? null,
      municipality_id: parsed.data.municipality_id ?? null,
      price_kind: parsed.data.price_kind,
      service_modality: parsed.data.service_modality,
      price_gtq_gallon,
      original_price: parsed.data.original_price,
      original_unit: parsed.data.original_unit,
      observed_at: parsed.data.observed_at,
      published_at: parsed.data.published_at ?? null,
      data_source_id: parsed.data.data_source_id,
      import_job_id: null,
      source_url: parsed.data.source_url || null,
      notes: parsed.data.notes || null,
      dedupe_hash,
      created_by: req.authUser!.id,
    });

    if (result.inserted) {
      localStore.markSourceSynced(parsed.data.data_source_id);
      localStore.appendAuditLog({
        actor_id: req.authUser!.id,
        actor_email: req.authUser!.email,
        action: 'official_price_recorded',
        entity_type: 'official_prices',
        entity_id: result.record.id,
        metadata: {
          fuel_code: parsed.data.fuel_code,
          price_gtq_gallon,
          observed_at: parsed.data.observed_at,
        },
      });
    }

    return res.status(result.inserted ? 201 : 200).json({
      record: result.record,
      duplicate: !result.inserted,
    });
  });

  api.post('/admin/prices/station', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = createStationPriceManualSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error), code: 'VALIDATION_ERROR' });
    }
    const station = localStore.getStationById(parsed.data.station_id);
    if (!station) return res.status(404).json({ error: 'Estación no encontrada.', code: 'NOT_FOUND' });
    const fuel = localStore.getFuelByCode(parsed.data.fuel_code);
    if (!fuel) return res.status(400).json({ error: 'Combustible inválido.', code: 'INVALID_FUEL' });

    const price_gtq_gallon = toGallonPrice(parsed.data.original_price, parsed.data.original_unit);
    if (price_gtq_gallon < 5 || price_gtq_gallon > 150) {
      return res.status(400).json({
        error: `Precio Q${price_gtq_gallon.toFixed(2)}/gal fuera del rango permitido.`,
        code: 'PRICE_OUT_OF_RANGE',
      });
    }

    const dedupe_hash = buildStationDedupeHash({
      station_id: station.id,
      fuel_code: parsed.data.fuel_code,
      service_modality: parsed.data.service_modality,
      observed_at: parsed.data.observed_at,
      price_gtq_gallon,
    });

    const result = localStore.insertStationPrice({
      station_id: station.id,
      fuel_type_id: fuel.id,
      service_modality: parsed.data.service_modality,
      price_gtq_gallon,
      original_price: parsed.data.original_price,
      original_unit: parsed.data.original_unit,
      observed_at: parsed.data.observed_at,
      data_source_id: 'src-manual',
      price_report_id: null,
      import_job_id: null,
      verification_state: 'verified',
      dedupe_hash,
      notes: parsed.data.notes || null,
      created_by: req.authUser!.id,
    });

    if (result.inserted) {
      localStore.appendAuditLog({
        actor_id: req.authUser!.id,
        actor_email: req.authUser!.email,
        action: 'station_price_recorded',
        entity_type: 'station_prices',
        entity_id: result.record.id,
        metadata: {
          station_id: station.id,
          fuel_code: parsed.data.fuel_code,
          price_gtq_gallon,
        },
      });
    }

    return res.status(result.inserted ? 201 : 200).json({
      record: result.record,
      duplicate: !result.inserted,
    });
  });

  // Data Engine — Importaciones (archivo CSV/XLSX/PDF o texto CSV)
  api.get('/admin/imports', requireAuth, requireAdmin, (req, res) => {
    const p = paginationQuerySchema.safeParse(req.query);
    if (!p.success) {
      return res.status(400).json({ error: formatZodError(p.error), code: 'VALIDATION_ERROR' });
    }
    res.json(paginate(localStore.getImportJobs(), p.data.page, p.data.page_size));
  });

  async function runAndPersistImport(params: {
    buffer: Buffer;
    format: ImportFormat;
    target: 'official_prices' | 'station_prices';
    data_source_id: string;
    source_url: string | null;
    published_at: string | null;
    file_name: string | null;
    actor: AuthUser;
  }) {
    const existingHashes =
      params.target === 'official_prices'
        ? localStore.getExistingOfficialHashes()
        : localStore.getExistingStationHashes();

    try {
      const result = await executeDataEnginePipeline(params.buffer, {
        target: params.target,
        format: params.format,
        data_source_id: params.data_source_id,
        source_url: params.source_url,
        published_at: params.published_at,
        file_name: params.file_name,
        departments: localStore.getDepartments(),
        municipalities: localStore.getMunicipalities(),
        stations: localStore.getStations({ include_inactive: true }),
        existingHashes,
      });

      let inserted = 0;
      for (const row of result.valid_rows) {
        const fuel = localStore.getFuelByCode(row.fuel_code);
        if (!fuel) continue;

        if (params.target === 'official_prices') {
          const outcome = localStore.insertOfficialPrice({
            fuel_type_id: fuel.id,
            department_id: row.department_id,
            municipality_id: row.municipality_id,
            price_kind: row.price_kind,
            service_modality: row.service_modality,
            price_gtq_gallon: row.price_gtq_gallon,
            original_price: row.original_price,
            original_unit: row.original_unit,
            observed_at: row.observed_at,
            published_at: params.published_at,
            data_source_id: params.data_source_id,
            import_job_id: null,
            source_url: params.source_url,
            notes: row.notes,
            dedupe_hash: row.dedupe_hash,
            created_by: params.actor.id,
          });
          if (outcome.inserted) inserted++;
        } else if (row.station_id) {
          const outcome = localStore.insertStationPrice({
            station_id: row.station_id,
            fuel_type_id: fuel.id,
            service_modality: row.service_modality,
            price_gtq_gallon: row.price_gtq_gallon,
            original_price: row.original_price,
            original_unit: row.original_unit,
            observed_at: row.observed_at,
            data_source_id: params.data_source_id,
            price_report_id: null,
            import_job_id: null,
            verification_state: 'verified',
            dedupe_hash: row.dedupe_hash,
            notes: row.notes,
            created_by: params.actor.id,
          });
          if (outcome.inserted) inserted++;
        }
      }

      if (inserted > 0) {
        localStore.markSourceSynced(params.data_source_id);
      }

      const status =
        result.rows_rejected > 0 ? 'completed_with_errors' : 'completed';

      const job = localStore.recordImportJob({
        data_source_id: params.data_source_id,
        source_url: params.source_url,
        file_name: params.file_name,
        file_hash: result.file_hash,
        document_type: params.format,
        status,
        published_at: params.published_at,
        rows_total: result.rows_total,
        rows_valid: result.rows_valid,
        rows_inserted: inserted,
        rows_duplicates: result.rows_duplicates,
        rows_rejected: result.rows_rejected,
        errors_json: result.errors.slice(0, 100),
        executed_by: params.actor.id,
      });

      localStore.appendAuditLog({
        actor_id: params.actor.id,
        actor_email: params.actor.email,
        action: 'data_engine_import',
        entity_type: 'import_jobs',
        entity_id: job.id,
        metadata: {
          format: params.format,
          target: params.target,
          inserted,
          duplicates: result.rows_duplicates,
          rejected: result.rows_rejected,
        },
      });

      return job;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Fallo de procesamiento.';
      const job = localStore.recordImportJob({
        data_source_id: params.data_source_id,
        source_url: params.source_url,
        file_name: params.file_name,
        file_hash: null,
        document_type: params.format,
        status: 'failed',
        published_at: params.published_at,
        rows_total: 0,
        rows_valid: 0,
        rows_inserted: 0,
        rows_duplicates: 0,
        rows_rejected: 0,
        errors_json: [{ row: 0, field: 'archivo', message }],
        executed_by: params.actor.id,
      });
      throw Object.assign(new Error(message), { job });
    }
  }

  api.post(
    '/admin/imports/file',
    importLimiter,
    requireAuth,
    requireAdmin,
    upload.single('file'),
    async (req: AuthenticatedRequest, res) => {
      if (!req.file) {
        return res.status(400).json({ error: 'Debes adjuntar un archivo CSV, Excel o PDF.', code: 'FILE_REQUIRED' });
      }
      const format = detectFormatFromFilename(req.file.originalname);
      if (!format) {
        return res.status(400).json({ error: 'Extensión de archivo no soportada.', code: 'UNSUPPORTED_FORMAT' });
      }

      const target =
        req.body.target === 'station_prices' ? 'station_prices' : 'official_prices';
      const data_source_id = String(req.body.data_source_id || 'src-mem-ref');
      const source_url = typeof req.body.source_url === 'string' && req.body.source_url.trim()
        ? req.body.source_url.trim()
        : null;
      const published_at = typeof req.body.published_at === 'string' && req.body.published_at.trim()
        ? req.body.published_at.trim()
        : null;

      try {
        const job = await runAndPersistImport({
          buffer: req.file.buffer,
          format,
          target,
          data_source_id,
          source_url,
          published_at,
          file_name: req.file.originalname,
          actor: req.authUser!,
        });
        return res.status(201).json({ job });
      } catch (err) {
        return res.status(422).json({
          error: err instanceof Error ? err.message : 'No se pudo importar el archivo.',
          code: 'IMPORT_FAILED',
          job: (err as { job?: unknown }).job ?? null,
        });
      }
    }
  );

  api.post(
    '/admin/imports/text',
    importLimiter,
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res) => {
      const parsed = textImportSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: formatZodError(parsed.error), code: 'VALIDATION_ERROR' });
      }

      try {
        const job = await runAndPersistImport({
          buffer: Buffer.from(parsed.data.content, 'utf-8'),
          format: parsed.data.format,
          target: parsed.data.target,
          data_source_id: parsed.data.data_source_id,
          source_url: parsed.data.source_url ?? null,
          published_at: parsed.data.published_at ?? null,
          file_name: parsed.data.file_name ?? 'pegado-manual.csv',
          actor: req.authUser!,
        });
        return res.status(201).json({ job });
      } catch (err) {
        return res.status(422).json({
          error: err instanceof Error ? err.message : 'No se pudo procesar el texto CSV.',
          code: 'IMPORT_FAILED',
          job: (err as { job?: unknown }).job ?? null,
        });
      }
    }
  );

  // Gestión de fuentes de datos (admin)
  api.post('/admin/sources', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = createDataSourceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error), code: 'VALIDATION_ERROR' });
    }
    try {
      const source = localStore.createDataSource({
        ...parsed.data,
        source_url: parsed.data.source_url || null,
        limitations: parsed.data.limitations || null,
      });
      localStore.appendAuditLog({
        actor_id: req.authUser!.id,
        actor_email: req.authUser!.email,
        action: 'data_source_created',
        entity_type: 'data_sources',
        entity_id: source.id,
        metadata: { code: source.code, name: source.name },
      });
      return res.status(201).json({ source });
    } catch (err) {
      return res.status(409).json({
        error: err instanceof Error ? err.message : 'No se pudo crear la fuente.',
        code: 'SOURCE_EXISTS',
      });
    }
  });

  // Gestión de usuarios y colaboradores (admin)
  api.get('/admin/users', requireAuth, requireAdmin, (_req, res) => {
    res.json({ items: localStore.listUsers() });
  });

  api.patch('/admin/users/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = updateUserAccessSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error), code: 'VALIDATION_ERROR' });
    }
    const updated = localStore.updateUserAccess(req.params.id, parsed.data);
    if (!updated) {
      return res.status(404).json({ error: 'Usuario no encontrado.', code: 'NOT_FOUND' });
    }
    localStore.appendAuditLog({
      actor_id: req.authUser!.id,
      actor_email: req.authUser!.email,
      action: 'user_access_updated',
      entity_type: 'profiles',
      entity_id: updated.id,
      metadata: parsed.data as Record<string, unknown>,
    });
    res.json({ user: updated });
  });

  // Auditoría (admin)
  api.get('/admin/audit-logs', requireAuth, requireAdmin, (req, res) => {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit || 100)));
    res.json({ items: localStore.getAuditLogs(limit) });
  });

  // Manejo de errores de carga de archivos y rutas desconocidas
  api.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({
        error: err.code === 'LIMIT_FILE_SIZE' ? 'El archivo supera el límite de 5 MB.' : err.message,
        code: 'UPLOAD_ERROR',
      });
    }
    return res.status(400).json({ error: err.message || 'Error en la solicitud.', code: 'BAD_REQUEST' });
  });

  api.use((_req, res) => {
    res.status(404).json({ error: 'Endpoint no encontrado en /api/v1.', code: 'NOT_FOUND' });
  });

  app.use('/api/v1', api);
  return app;
}
