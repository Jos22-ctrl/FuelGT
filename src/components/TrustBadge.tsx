import { CheckCircle2, Clock3, ShieldCheck, AlertTriangle } from 'lucide-react';
import type { TrustLabel } from '../shared/types.ts';

const TRUST_STYLES: Record<
  TrustLabel,
  { label: string; className: string; Icon: typeof ShieldCheck; title: string }
> = {
  OFFICIAL: {
    label: 'OFICIAL',
    className: 'bg-[#EAF3F1] text-[#0F5C4D] border-[#0F5C4D]/25',
    Icon: ShieldCheck,
    title: 'Información publicada por una fuente institucional',
  },
  VERIFIED: {
    label: 'VERIFICADA',
    className: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#1D4ED8]/25',
    Icon: CheckCircle2,
    title: 'Información individual comprobada',
  },
  REPORTED: {
    label: 'REPORTADA',
    className: 'bg-[#FEFCE8] text-[#A16207] border-[#A16207]/25',
    Icon: AlertTriangle,
    title: 'Información enviada por un colaborador, pendiente de validación',
  },
  OUTDATED: {
    label: 'DESACTUALIZADA',
    className: 'bg-[#FEF2F2] text-[#991B1B] border-[#991B1B]/25',
    Icon: Clock3,
    title: 'Información que superó el período de vigencia definido',
  },
};

export function TrustBadge({ label }: { label: TrustLabel }) {
  const cfg = TRUST_STYLES[label];
  const Icon = cfg.Icon;
  return (
    <span
      title={cfg.title}
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wide ${cfg.className}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {cfg.label}
    </span>
  );
}
