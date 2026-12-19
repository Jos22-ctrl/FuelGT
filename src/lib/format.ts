import type {
  OfficialPriceKind,
  ReportStatus,
  ServiceModality,
} from '../shared/types.ts';

export function formatGtq(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `Q ${value.toFixed(2)}`;
}

export function formatGtqDelta(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Sin comparación';
  const sign = value > 0 ? '+' : '';
  return `${sign}Q ${value.toFixed(2)}`;
}

export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

export function formatDateGt(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Sin registros';
  const datePart = isoDate.slice(0, 10);
  const [y, m, d] = datePart.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('es-GT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'America/Guatemala',
  }).format(date);
}

export function formatDateTimeGt(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('es-GT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Guatemala',
  }).format(date);
}

export function modalityLabel(modality: ServiceModality): string {
  if (modality === 'self_service') return 'Autoservicio';
  if (modality === 'full_service') return 'Servicio completo';
  return 'No especificada';
}

export function officialPriceKindLabel(kind: OfficialPriceKind): string {
  switch (kind) {
    case 'published':
      return 'Publicado';
    case 'reference':
      return 'Referencia';
    case 'monitored':
      return 'Monitoreado';
    case 'minimum':
      return 'Mínimo disponible';
  }
}

export function reportStatusLabel(status: ReportStatus): string {
  switch (status) {
    case 'pending':
      return 'Pendiente';
    case 'under_review':
      return 'En revisión';
    case 'approved':
      return 'Aprobado';
    case 'rejected':
      return 'Rechazado';
  }
}

export function todayIsoGt(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Guatemala',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function downloadCsvFile(filename: string, headers: string[], rows: Array<Array<string | number | null>>) {
  const escapeCell = (value: string | number | null) => {
    const raw = String(value ?? '');
    const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${neutralized.replace(/"/g, '""')}"`;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
