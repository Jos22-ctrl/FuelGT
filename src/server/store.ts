import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  INITIAL_BRANDS,
  INITIAL_DATA_SOURCES,
  INITIAL_DEPARTMENTS,
  INITIAL_FUEL_TYPES,
  INITIAL_JUTIAPA_MUNICIPALITIES,
} from '../shared/catalogs.ts';
import type {
  AppRole,
  AuditLog,
  AuthUser,
  Brand,
  DataSource,
  Department,
  FuelCode,
  FuelType,
  ImportFormat,
  ImportJob,
  ImportJobError,
  ImportStatus,
  Municipality,
  OfficialPriceKind,
  OfficialPriceRecord,
  PriceReport,
  ServiceModality,
  Station,
  StationPriceRecord,
  TrustLabel,
  UserDirectoryItem,
} from '../shared/types.ts';
import { buildOfficialDedupeHash } from '../data-engine/validators/duplicate-validator.ts';
import { PUBLIC_MEM_REFERENCE_RECORDS } from '../shared/public-mem-data.ts';
import { VERIFIED_JUTIAPA_STATIONS } from '../shared/verified-stations.ts';
import { isDateOutdated } from './security.ts';

export const OFFICIAL_OUTDATED_DAYS = Number(process.env.OFFICIAL_OUTDATED_DAYS || 10);
export const STATION_OUTDATED_DAYS = Number(process.env.PRICE_OUTDATED_DAYS || 14);

export interface StoredUserRecord {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  organization: string | null;
  department_id: string | null;
  roles: AppRole[];
  is_authorized_collaborator: boolean;
  created_at: string;
}

interface StoredOfficialPrice {
  id: string;
  fuel_type_id: string;
  department_id: string | null;
  municipality_id: string | null;
  price_kind: OfficialPriceKind;
  service_modality: ServiceModality;
  price_gtq_gallon: number;
  original_price: number;
  original_unit: string;
  observed_at: string;
  published_at: string | null;
  data_source_id: string;
  import_job_id: string | null;
  source_url: string | null;
  notes: string | null;
  dedupe_hash: string;
  created_by: string | null;
  created_at: string;
}

interface StoredStationPrice {
  id: string;
  station_id: string;
  fuel_type_id: string;
  service_modality: ServiceModality;
  price_gtq_gallon: number;
  original_price: number;
  original_unit: string;
  observed_at: string;
  data_source_id: string | null;
  price_report_id: string | null;
  import_job_id: string | null;
  verification_state: 'verified' | 'reported';
  dedupe_hash: string;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

interface StoredPriceReport {
  id: string;
  reporter_id: string;
  station_id: string | null;
  proposed_station_name: string | null;
  proposed_brand_id: string | null;
  department_id: string;
  municipality_id: string;
  fuel_type_id: string;
  service_modality: ServiceModality;
  price_gtq_gallon: number;
  original_price: number;
  original_unit: string;
  observed_at: string;
  evidence_url: string | null;
  notes: string | null;
  status: 'pending' | 'under_review' | 'approved' | 'rejected';
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface StoredCommunityVote {
  id: string;
  station_id: string;
  fuel_code: FuelCode;
  voter_hash: string;
  price_gtq_gallon: number;
  agrees_with_mem: boolean;
  created_at: string;
  updated_at: string;
}

interface LocalDatabaseState {
  departments: Department[];
  municipalities: Municipality[];
  brands: Brand[];
  fuel_types: FuelType[];
  data_sources: DataSource[];
  stations: Station[];
  official_prices: StoredOfficialPrice[];
  station_prices: StoredStationPrice[];
  price_reports: StoredPriceReport[];
  community_votes: StoredCommunityVote[];
  import_jobs: Array<Omit<ImportJob, 'source_name' | 'executed_by_name'>>;
  users: StoredUserRecord[];
  audit_logs: AuditLog[];
}

const DATA_DIR =
  process.env.VERCEL === '1'
    ? path.join('/tmp', '.fuelgt-local')
    : path.resolve(process.cwd(), '.fuelgt-local');
const DATA_FILE = path.join(DATA_DIR, 'store.json');

function createInitialState(): LocalDatabaseState {
  return {
    departments: structuredClone(INITIAL_DEPARTMENTS),
    municipalities: structuredClone(INITIAL_JUTIAPA_MUNICIPALITIES),
    brands: structuredClone(INITIAL_BRANDS),
    fuel_types: structuredClone(INITIAL_FUEL_TYPES),
    data_sources: structuredClone(INITIAL_DATA_SOURCES),
    // Sin estaciones, precios oficiales ni precios individuales inventados:
    stations: [],
    official_prices: [],
    station_prices: [],
    price_reports: [],
    community_votes: [],
    import_jobs: [],
    users: [],
    audit_logs: [],
  };
}

class LocalStore {
  private state: LocalDatabaseState;

  constructor() {
    this.state = this.loadFromDisk();
    this.ensurePublicMemReferenceLoaded();
    this.ensureVerifiedStationsLoaded();
  }

  private ensureVerifiedStationsLoaded(): void {
    const existingIds = new Set(this.state.stations.map((s) => s.id));
    let added = 0;
    const now = new Date().toISOString();

    for (const seed of VERIFIED_JUTIAPA_STATIONS) {
      if (existingIds.has(seed.id)) continue;
      this.state.stations.push({
        ...seed,
        is_active: true,
        created_at: now,
        updated_at: now,
      });
      existingIds.add(seed.id);
      added++;
    }

    if (added > 0) {
      this.persist();
    }
  }

  private ensurePublicMemReferenceLoaded(): void {
    // Asegurar que Guatemala (ref. metropolitana) esté activo para comparación
    const gt = this.state.departments.find((d) => d.id === 'dep-01');
    if (gt) gt.is_active = true;

    const existing = new Set(this.state.official_prices.map((p) => p.dedupe_hash));
    let added = 0;

    for (const item of PUBLIC_MEM_REFERENCE_RECORDS) {
      const fuel = this.state.fuel_types.find((f) => f.code === item.fuel_code);
      if (!fuel) continue;

      const dedupe_hash = buildOfficialDedupeHash({
        fuel_code: item.fuel_code,
        department_id: item.department_id,
        municipality_id: item.municipality_id,
        price_kind: item.price_kind,
        service_modality: item.service_modality,
        observed_at: item.observed_at,
        data_source_id: item.data_source_id,
        price_gtq_gallon: item.price_gtq_gallon,
      });

      if (existing.has(dedupe_hash)) continue;
      existing.add(dedupe_hash);

      this.state.official_prices.push({
        id: `off-mem-${crypto.createHash('sha1').update(dedupe_hash).digest('hex').slice(0, 12)}`,
        fuel_type_id: fuel.id,
        department_id: item.department_id,
        municipality_id: item.municipality_id,
        price_kind: item.price_kind,
        service_modality: item.service_modality,
        price_gtq_gallon: item.price_gtq_gallon,
        original_price: item.price_gtq_gallon,
        original_unit: 'GTQ/galón',
        observed_at: item.observed_at,
        published_at: item.published_at,
        data_source_id: item.data_source_id,
        import_job_id: null,
        source_url: item.source_url,
        notes: item.notes,
        dedupe_hash,
        created_by: null,
        created_at: new Date().toISOString(),
      });
      added++;
    }

    if (added > 0) {
      const srcRef = this.state.data_sources.find((s) => s.id === 'src-mem-ref');
      if (srcRef && !srcRef.last_synced_at) {
        srcRef.last_synced_at = '2026-12-15T18:00:00Z';
      }
      const srcMon = this.state.data_sources.find((s) => s.id === 'src-mem-mon');
      if (srcMon && !srcMon.last_synced_at) {
        srcMon.last_synced_at = '2026-12-15T18:00:00Z';
      }
      this.persist();
    }
  }

  private loadFromDisk(): LocalDatabaseState {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<LocalDatabaseState>;
        const base = createInitialState();
        return {
          ...base,
          ...parsed,
          departments: parsed.departments?.length ? parsed.departments : base.departments,
          municipalities: parsed.municipalities?.length ? parsed.municipalities : base.municipalities,
          brands: parsed.brands?.length ? parsed.brands : base.brands,
          fuel_types: parsed.fuel_types?.length ? parsed.fuel_types : base.fuel_types,
          data_sources: parsed.data_sources?.length ? parsed.data_sources : base.data_sources,
          community_votes: Array.isArray(parsed.community_votes) ? parsed.community_votes : [],
        };
      }
    } catch {
      // Si el archivo local falla, iniciar con catálogos oficiales limpios
    }
    return createInitialState();
  }

  private persist(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.state, null, 2), 'utf-8');
    } catch {
      // En entornos de solo lectura (ej. serverless sin volumen), operar en memoria
    }
  }

  // ---- Catálogos ----
  getDepartments(): Department[] {
    return this.state.departments;
  }

  getMunicipalities(departmentId?: string): Municipality[] {
    if (!departmentId) return this.state.municipalities;
    return this.state.municipalities.filter((m) => m.department_id === departmentId);
  }

  getBrands(): Brand[] {
    return this.state.brands;
  }

  getFuelTypes(): FuelType[] {
    return [...this.state.fuel_types].sort((a, b) => a.display_order - b.display_order);
  }

  getFuelByCode(code: FuelCode): FuelType | undefined {
    return this.state.fuel_types.find((f) => f.code === code);
  }

  getDataSources(): DataSource[] {
    return this.state.data_sources;
  }

  createDataSource(input: Omit<DataSource, 'id' | 'last_synced_at' | 'is_active'>): DataSource {
    if (this.state.data_sources.some((s) => s.code === input.code)) {
      throw new Error(`Ya existe una fuente con el código "${input.code}".`);
    }
    const created: DataSource = {
      id: `src-${crypto.randomUUID()}`,
      ...input,
      is_active: true,
      last_synced_at: null,
    };
    this.state.data_sources.push(created);
    this.persist();
    return created;
  }

  markSourceSynced(sourceId: string): void {
    const src = this.state.data_sources.find((s) => s.id === sourceId);
    if (src) {
      src.last_synced_at = new Date().toISOString();
      this.persist();
    }
  }

  // ---- Usuarios y Auth ----
  hasAdmin(): boolean {
    return this.state.users.some((u) => u.roles.includes('admin'));
  }

  findUserByEmail(email: string): StoredUserRecord | undefined {
    const key = email.trim().toLowerCase();
    return this.state.users.find((u) => u.email.toLowerCase() === key);
  }

  findUserById(id: string): StoredUserRecord | undefined {
    return this.state.users.find((u) => u.id === id);
  }

  toPublicUser(user: StoredUserRecord): AuthUser {
    return {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      organization: user.organization,
      roles: user.roles,
      is_authorized_collaborator: user.is_authorized_collaborator,
      department_id: user.department_id,
      created_at: user.created_at,
    };
  }

  createUser(input: {
    email: string;
    password_hash: string;
    full_name: string;
    organization?: string | null;
    roles: AppRole[];
    is_authorized_collaborator: boolean;
  }): AuthUser {
    if (this.findUserByEmail(input.email)) {
      throw new Error('Ya existe una cuenta registrada con ese correo.');
    }
    const record: StoredUserRecord = {
      id: crypto.randomUUID(),
      email: input.email.trim().toLowerCase(),
      password_hash: input.password_hash,
      full_name: input.full_name.trim(),
      organization: input.organization?.trim() || null,
      department_id: 'dep-22',
      roles: [...new Set(input.roles)],
      is_authorized_collaborator: input.is_authorized_collaborator,
      created_at: new Date().toISOString(),
    };
    this.state.users.push(record);
    this.persist();
    return this.toPublicUser(record);
  }

  listUsers(): UserDirectoryItem[] {
    return this.state.users.map((u) => ({
      ...this.toPublicUser(u),
      reports_count: this.state.price_reports.filter((r) => r.reporter_id === u.id).length,
    }));
  }

  updateUserAccess(
    userId: string,
    patch: { is_authorized_collaborator?: boolean; grant_admin?: boolean }
  ): AuthUser | null {
    const user = this.findUserById(userId);
    if (!user) return null;
    if (typeof patch.is_authorized_collaborator === 'boolean') {
      user.is_authorized_collaborator = patch.is_authorized_collaborator;
    }
    if (patch.grant_admin === true && !user.roles.includes('admin')) {
      user.roles.push('admin');
    } else if (patch.grant_admin === false) {
      user.roles = user.roles.filter((r) => r !== 'admin');
      if (user.roles.length === 0) user.roles.push('collaborator');
    }
    this.persist();
    return this.toPublicUser(user);
  }

  // ---- Estaciones ----
  private enrichStation(station: Station): Station {
    const brand = this.state.brands.find((b) => b.id === station.brand_id);
    const dept = this.state.departments.find((d) => d.id === station.department_id);
    const mun = this.state.municipalities.find((m) => m.id === station.municipality_id);
    const latestPrices: Partial<Record<FuelCode, StationPriceRecord>> = {};

    const stationPrices = this.getStationPrices({ station_id: station.id });
    for (const code of ['superior', 'regular', 'diesel'] as FuelCode[]) {
      const latest = stationPrices.find((p) => p.fuel_code === code);
      if (latest) latestPrices[code] = latest;
    }

    return {
      ...station,
      brand_name: brand?.name ?? 'Sin marca',
      department_name: dept?.name ?? '',
      municipality_name: mun?.name ?? '',
      latest_prices: latestPrices,
    };
  }

  getStations(filters?: {
    department_id?: string;
    municipality_id?: string;
    brand_id?: string;
    search?: string;
    include_inactive?: boolean;
  }): Station[] {
    return this.state.stations
      .filter((s) => (filters?.include_inactive ? true : s.is_active))
      .filter((s) => (!filters?.department_id ? true : s.department_id === filters.department_id))
      .filter((s) => (!filters?.municipality_id ? true : s.municipality_id === filters.municipality_id))
      .filter((s) => (!filters?.brand_id ? true : s.brand_id === filters.brand_id))
      .filter((s) => {
        if (!filters?.search?.trim()) return true;
        const norm = (value: string) =>
          value
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');
        const q = norm(filters.search.trim());
        const mun = this.state.municipalities.find((m) => m.id === s.municipality_id)?.name ?? '';
        const brand = this.state.brands.find((b) => b.id === s.brand_id)?.name ?? '';
        return (
          norm(s.commercial_name).includes(q) ||
          norm(s.address ?? '').includes(q) ||
          norm(mun).includes(q) ||
          norm(brand).includes(q)
        );
      })
      .map((s) => this.enrichStation(s))
      .sort((a, b) => a.commercial_name.localeCompare(b.commercial_name, 'es'));
  }

  getStationById(id: string): Station | null {
    const station = this.state.stations.find((s) => s.id === id);
    return station ? this.enrichStation(station) : null;
  }

  createStation(input: {
    commercial_name: string;
    brand_id: string;
    department_id: string;
    municipality_id: string;
    address?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    coordinates_verified?: boolean;
    source_notes?: string | null;
  }): Station {
    const now = new Date().toISOString();
    const record: Station = {
      id: `sta-${crypto.randomUUID()}`,
      commercial_name: input.commercial_name.trim(),
      brand_id: input.brand_id,
      department_id: input.department_id,
      municipality_id: input.municipality_id,
      address: input.address?.trim() || null,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      coordinates_verified: Boolean(input.coordinates_verified && input.latitude != null),
      is_active: true,
      source_notes: input.source_notes?.trim() || null,
      created_at: now,
      updated_at: now,
    };
    this.state.stations.push(record);
    this.persist();
    return this.enrichStation(record);
  }

  updateStation(id: string, patch: Partial<Station>): Station | null {
    const station = this.state.stations.find((s) => s.id === id);
    if (!station) return null;
    Object.assign(station, patch, { updated_at: new Date().toISOString() });
    this.persist();
    return this.enrichStation(station);
  }

  // ---- Precios oficiales (append-only) ----
  getExistingOfficialHashes(): Set<string> {
    return new Set(this.state.official_prices.map((p) => p.dedupe_hash));
  }

  private enrichOfficialPrice(p: StoredOfficialPrice): OfficialPriceRecord {
    const fuel = this.state.fuel_types.find((f) => f.id === p.fuel_type_id);
    const dept = p.department_id
      ? this.state.departments.find((d) => d.id === p.department_id)
      : null;
    const mun = p.municipality_id
      ? this.state.municipalities.find((m) => m.id === p.municipality_id)
      : null;
    const src = this.state.data_sources.find((s) => s.id === p.data_source_id);
    const outdated = isDateOutdated(p.observed_at, OFFICIAL_OUTDATED_DAYS);
    const trust_label: TrustLabel = outdated ? 'OUTDATED' : 'OFFICIAL';

    return {
      id: p.id,
      fuel_type_id: p.fuel_type_id,
      fuel_code: fuel?.code ?? 'superior',
      fuel_name: fuel?.name ?? 'Gasolina',
      department_id: p.department_id,
      department_name: dept?.name ?? 'Referencia nacional',
      municipality_id: p.municipality_id,
      municipality_name: mun?.name ?? null,
      price_kind: p.price_kind,
      service_modality: p.service_modality,
      price_gtq_gallon: p.price_gtq_gallon,
      original_price: p.original_price,
      original_unit: p.original_unit,
      observed_at: p.observed_at,
      published_at: p.published_at,
      data_source_id: p.data_source_id,
      source_name: src?.name ?? 'Fuente registrada',
      source_institution: src?.institution ?? '',
      source_url: p.source_url ?? src?.source_url ?? null,
      import_job_id: p.import_job_id,
      notes: p.notes,
      trust_label,
      is_outdated: outdated,
      created_at: p.created_at,
    };
  }

  getOfficialPrices(filters?: {
    department_id?: string;
    municipality_id?: string;
    fuel_code?: FuelCode;
    price_kind?: OfficialPriceKind;
    service_modality?: ServiceModality;
    from_date?: string;
    to_date?: string;
  }): OfficialPriceRecord[] {
    return this.state.official_prices
      .map((p) => this.enrichOfficialPrice(p))
      .filter((p) =>
        !filters?.department_id || filters.department_id === 'all'
          ? true
          : !p.department_id || p.department_id === filters.department_id
      )
      .filter((p) =>
        !filters?.municipality_id
          ? true
          : !p.municipality_id || p.municipality_id === filters.municipality_id
      )
      .filter((p) => (!filters?.fuel_code ? true : p.fuel_code === filters.fuel_code))
      .filter((p) => (!filters?.price_kind ? true : p.price_kind === filters.price_kind))
      .filter((p) =>
        !filters?.service_modality ? true : p.service_modality === filters.service_modality
      )
      .filter((p) => (!filters?.from_date ? true : p.observed_at >= filters.from_date))
      .filter((p) => (!filters?.to_date ? true : p.observed_at <= filters.to_date))
      .sort((a, b) => {
        if (a.observed_at !== b.observed_at) return b.observed_at.localeCompare(a.observed_at);
        return b.created_at.localeCompare(a.created_at);
      });
  }

  insertOfficialPrice(input: Omit<StoredOfficialPrice, 'id' | 'created_at'>): {
    record: OfficialPriceRecord;
    inserted: boolean;
  } {
    const existing = this.state.official_prices.find((p) => p.dedupe_hash === input.dedupe_hash);
    if (existing) {
      return { record: this.enrichOfficialPrice(existing), inserted: false };
    }
    const stored: StoredOfficialPrice = {
      id: `off-${crypto.randomUUID()}`,
      ...input,
      created_at: new Date().toISOString(),
    };
    this.state.official_prices.push(stored);
    this.persist();
    return { record: this.enrichOfficialPrice(stored), inserted: true };
  }

  // ---- Precios individuales de estaciones (append-only) ----
  getExistingStationHashes(): Set<string> {
    return new Set(this.state.station_prices.map((p) => p.dedupe_hash));
  }

  private enrichStationPrice(p: StoredStationPrice): StationPriceRecord {
    const station = this.state.stations.find((s) => s.id === p.station_id);
    const brand = station ? this.state.brands.find((b) => b.id === station.brand_id) : null;
    const dept = station ? this.state.departments.find((d) => d.id === station.department_id) : null;
    const mun = station ? this.state.municipalities.find((m) => m.id === station.municipality_id) : null;
    const fuel = this.state.fuel_types.find((f) => f.id === p.fuel_type_id);
    const src = p.data_source_id
      ? this.state.data_sources.find((s) => s.id === p.data_source_id)
      : null;
    const outdated = isDateOutdated(p.observed_at, STATION_OUTDATED_DAYS);
    const trust_label: TrustLabel = outdated
      ? 'OUTDATED'
      : p.verification_state === 'verified'
        ? 'VERIFIED'
        : 'REPORTED';

    return {
      id: p.id,
      station_id: p.station_id,
      station_name: station?.commercial_name ?? 'Estación registrada',
      brand_id: station?.brand_id ?? '',
      brand_name: brand?.name ?? '',
      department_id: station?.department_id ?? '',
      department_name: dept?.name ?? '',
      municipality_id: station?.municipality_id ?? '',
      municipality_name: mun?.name ?? '',
      fuel_type_id: p.fuel_type_id,
      fuel_code: fuel?.code ?? 'superior',
      fuel_name: fuel?.name ?? 'Gasolina',
      service_modality: p.service_modality,
      price_gtq_gallon: p.price_gtq_gallon,
      original_price: p.original_price,
      original_unit: p.original_unit,
      observed_at: p.observed_at,
      data_source_id: p.data_source_id,
      source_name: src?.name ?? (p.price_report_id ? 'Reporte aprobado de colaborador' : 'Registro manual'),
      price_report_id: p.price_report_id,
      verification_state: p.verification_state,
      trust_label,
      is_outdated: outdated,
      notes: p.notes,
      created_at: p.created_at,
    };
  }

  getStationPrices(filters?: {
    station_id?: string;
    department_id?: string;
    municipality_id?: string;
    brand_id?: string;
    fuel_code?: FuelCode;
    from_date?: string;
    to_date?: string;
  }): StationPriceRecord[] {
    return this.state.station_prices
      .map((p) => this.enrichStationPrice(p))
      .filter((p) => (!filters?.station_id ? true : p.station_id === filters.station_id))
      .filter((p) => (!filters?.department_id ? true : p.department_id === filters.department_id))
      .filter((p) => (!filters?.municipality_id ? true : p.municipality_id === filters.municipality_id))
      .filter((p) => (!filters?.brand_id ? true : p.brand_id === filters.brand_id))
      .filter((p) => (!filters?.fuel_code ? true : p.fuel_code === filters.fuel_code))
      .filter((p) => (!filters?.from_date ? true : p.observed_at >= filters.from_date))
      .filter((p) => (!filters?.to_date ? true : p.observed_at <= filters.to_date))
      .sort((a, b) => {
        if (a.observed_at !== b.observed_at) return b.observed_at.localeCompare(a.observed_at);
        return b.created_at.localeCompare(a.created_at);
      });
  }

  insertStationPrice(input: Omit<StoredStationPrice, 'id' | 'created_at'>): {
    record: StationPriceRecord;
    inserted: boolean;
  } {
    const existing = this.state.station_prices.find((p) => p.dedupe_hash === input.dedupe_hash);
    if (existing) {
      return { record: this.enrichStationPrice(existing), inserted: false };
    }
    const stored: StoredStationPrice = {
      id: `stp-${crypto.randomUUID()}`,
      ...input,
      created_at: new Date().toISOString(),
    };
    this.state.station_prices.push(stored);
    this.persist();
    return { record: this.enrichStationPrice(stored), inserted: true };
  }

  // ---- Reportes comunitarios ----
  private enrichReport(r: StoredPriceReport): PriceReport {
    const reporter = this.state.users.find((u) => u.id === r.reporter_id);
    const reviewer = r.reviewed_by ? this.state.users.find((u) => u.id === r.reviewed_by) : null;
    const station = r.station_id ? this.state.stations.find((s) => s.id === r.station_id) : null;
    const brandId = station?.brand_id ?? r.proposed_brand_id;
    const brand = brandId ? this.state.brands.find((b) => b.id === brandId) : null;
    const dept = this.state.departments.find((d) => d.id === r.department_id);
    const mun = this.state.municipalities.find((m) => m.id === r.municipality_id);
    const fuel = this.state.fuel_types.find((f) => f.id === r.fuel_type_id);

    return {
      ...r,
      reporter_name: reporter?.full_name ?? 'Colaborador',
      reporter_email: reporter?.email ?? '',
      station_name: station?.commercial_name ?? null,
      brand_name: brand?.name ?? null,
      department_name: dept?.name ?? '',
      municipality_name: mun?.name ?? '',
      fuel_code: fuel?.code ?? 'superior',
      fuel_name: fuel?.name ?? '',
      reviewer_name: reviewer?.full_name ?? null,
    };
  }

  createReport(input: Omit<StoredPriceReport, 'id' | 'status' | 'reviewed_by' | 'reviewed_at' | 'review_notes' | 'created_at' | 'updated_at'>): PriceReport {
    const now = new Date().toISOString();
    const record: StoredPriceReport = {
      id: `rep-${crypto.randomUUID()}`,
      ...input,
      status: 'pending',
      reviewed_by: null,
      reviewed_at: null,
      review_notes: null,
      created_at: now,
      updated_at: now,
    };
    this.state.price_reports.push(record);
    this.persist();
    return this.enrichReport(record);
  }

  getReportRaw(id: string): StoredPriceReport | undefined {
    return this.state.price_reports.find((r) => r.id === id);
  }

  getReports(filters?: { reporter_id?: string; status?: string }): PriceReport[] {
    return this.state.price_reports
      .filter((r) => (!filters?.reporter_id ? true : r.reporter_id === filters.reporter_id))
      .filter((r) => (!filters?.status ? true : r.status === filters.status))
      .map((r) => this.enrichReport(r))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  updateReportReview(
    id: string,
    patch: {
      status: 'under_review' | 'approved' | 'rejected';
      reviewed_by: string;
      review_notes?: string | null;
      station_id?: string | null;
    }
  ): PriceReport | null {
    const report = this.state.price_reports.find((r) => r.id === id);
    if (!report) return null;
    report.status = patch.status;
    report.reviewed_by = patch.reviewed_by;
    report.reviewed_at = new Date().toISOString();
    report.review_notes = patch.review_notes?.trim() || null;
    if (patch.station_id) report.station_id = patch.station_id;
    report.updated_at = new Date().toISOString();
    this.persist();
    return this.enrichReport(report);
  }

  // ---- Trabajos de importación ----
  recordImportJob(input: {
    data_source_id: string | null;
    source_url: string | null;
    file_name: string | null;
    file_hash: string | null;
    document_type: ImportFormat;
    status: ImportStatus;
    published_at: string | null;
    rows_total: number;
    rows_valid: number;
    rows_inserted: number;
    rows_duplicates: number;
    rows_rejected: number;
    errors_json: ImportJobError[];
    executed_by: string | null;
  }): ImportJob {
    const now = new Date().toISOString();
    const stored = {
      id: `imp-${crypto.randomUUID()}`,
      ...input,
      extracted_at: now,
      completed_at: now,
    };
    this.state.import_jobs.push(stored);
    this.persist();
    return this.enrichImportJob(stored);
  }

  private enrichImportJob(j: Omit<ImportJob, 'source_name' | 'executed_by_name'>): ImportJob {
    const src = j.data_source_id
      ? this.state.data_sources.find((s) => s.id === j.data_source_id)
      : null;
    const actor = j.executed_by ? this.state.users.find((u) => u.id === j.executed_by) : null;
    return {
      ...j,
      source_name: src?.name ?? 'Importación directa',
      executed_by_name: actor?.full_name ?? null,
    };
  }

  getImportJobs(): ImportJob[] {
    return [...this.state.import_jobs]
      .sort((a, b) => b.extracted_at.localeCompare(a.extracted_at))
      .map((j) => this.enrichImportJob(j));
  }

  // ---- Auditoría ----
  appendAuditLog(input: {
    actor_id: string | null;
    actor_email: string | null;
    action: string;
    entity_type: string;
    entity_id: string | null;
    metadata?: Record<string, unknown>;
  }): AuditLog {
    const entry: AuditLog = {
      id: `aud-${crypto.randomUUID()}`,
      actor_id: input.actor_id,
      actor_email: input.actor_email,
      action: input.action,
      entity_type: input.entity_type,
      entity_id: input.entity_id,
      metadata: input.metadata ?? {},
      created_at: new Date().toISOString(),
    };
    this.state.audit_logs.unshift(entry);
    if (this.state.audit_logs.length > 500) {
      this.state.audit_logs.length = 500;
    }
    this.persist();
    return entry;
  }

  getAuditLogs(limit = 100): AuditLog[] {
    return this.state.audit_logs.slice(0, limit);
  }

  // ---- Votos anónimos de la comunidad (nunca se guarda IP ni user-agent) ----
  getCommunityVotes(stationId: string, fuelCode?: FuelCode): StoredCommunityVote[] {
    return this.state.community_votes.filter(
      (v) => v.station_id === stationId && (!fuelCode || v.fuel_code === fuelCode)
    );
  }

  upsertCommunityVote(input: {
    station_id: string;
    fuel_code: FuelCode;
    voter_hash: string;
    price_gtq_gallon: number;
    agrees_with_mem: boolean;
  }): { vote: StoredCommunityVote; replaced: boolean } {
    const now = new Date();
    const nowIso = now.toISOString();
    // Limpiar votos antiguos (> 30 días) para mantener liviano store.json
    const pruneBeforeMs = now.getTime() - 30 * 24 * 60 * 60 * 1000;
    this.state.community_votes = this.state.community_votes.filter((v) => {
      const ts = Date.parse(v.updated_at);
      return Number.isNaN(ts) || ts >= pruneBeforeMs;
    });

    const existingIndex = this.state.community_votes.findIndex(
      (v) =>
        v.station_id === input.station_id &&
        v.fuel_code === input.fuel_code &&
        v.voter_hash === input.voter_hash
    );

    if (existingIndex >= 0) {
      const existing = this.state.community_votes[existingIndex];
      const updated: StoredCommunityVote = {
        ...existing,
        price_gtq_gallon: Number(input.price_gtq_gallon.toFixed(2)),
        agrees_with_mem: input.agrees_with_mem,
        updated_at: nowIso,
      };
      this.state.community_votes[existingIndex] = updated;
      this.persist();
      return { vote: updated, replaced: true };
    }

    const created: StoredCommunityVote = {
      id: `cv-${crypto.randomUUID()}`,
      station_id: input.station_id,
      fuel_code: input.fuel_code,
      voter_hash: input.voter_hash,
      price_gtq_gallon: Number(input.price_gtq_gallon.toFixed(2)),
      agrees_with_mem: input.agrees_with_mem,
      created_at: nowIso,
      updated_at: nowIso,
    };
    this.state.community_votes.push(created);
    this.persist();
    return { vote: created, replaced: false };
  }

  getCounts() {
    return {
      departments: this.state.departments.length,
      municipalities: this.state.municipalities.length,
      stations: this.state.stations.filter((s) => s.is_active).length,
      official_prices: this.state.official_prices.length,
      station_prices: this.state.station_prices.length,
      pending_reports: this.state.price_reports.filter(
        (r) => r.status === 'pending' || r.status === 'under_review'
      ).length,
      import_jobs: this.state.import_jobs.length,
    };
  }
}

export const localStore = new LocalStore();
