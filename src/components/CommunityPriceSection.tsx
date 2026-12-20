import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Loader2, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { apiRequest } from '../lib/api.ts';
import { formatGtq } from '../lib/format.ts';
import type {
  CommunityFuelPriceView,
  FuelCode,
  StationCommunityPriceResponse,
} from '../shared/types.ts';

const FUEL_ORDER: Array<{ code: FuelCode; label: string }> = [
  { code: 'superior', label: 'Superior' },
  { code: 'regular', label: 'Regular' },
  { code: 'diesel', label: 'Diésel' },
];

interface VoteResponse {
  replaced: boolean;
  vote_price_gtq_gallon: number;
  community_price: StationCommunityPriceResponse;
}

function formatDeltaOnly(delta: number | null): string | null {
  if (delta === null) return null;
  if (delta === 0) return '= MEM';
  const sign = delta > 0 ? '+' : '-';
  return `${sign}Q${Math.abs(delta).toFixed(2)}`;
}

function buildConsensusStatusLine(fuel: CommunityFuelPriceView): string {
  if (fuel.has_consensus) {
    return `Consenso de ${fuel.leading_votes_count} personas · últimos ${fuel.window_days} días`;
  }
  if (fuel.is_tie && fuel.tie_prices.length > 0) {
    const pricesText = fuel.tie_prices.map((p) => formatGtq(p)).join(' / ');
    return `Empate (${pricesText}) · se mantiene MEM`;
  }
  if (fuel.leading_price_gtq_gallon !== null && fuel.leading_votes_count > 0) {
    return `Va ganando ${formatGtq(fuel.leading_price_gtq_gallon)} · ${fuel.leading_votes_count} de ${fuel.min_votes_required} votos`;
  }
  return `Sin votos vigentes (ventana de ${fuel.window_days} días)`;
}

export function CommunityPriceSection({ stationId }: { stationId: string }) {
  const qc = useQueryClient();
  const [customFuel, setCustomFuel] = useState<FuelCode | null>(null);
  const [customPrice, setCustomPrice] = useState('');
  const [feedback, setFeedback] = useState<{
    fuel: FuelCode;
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const query = useQuery({
    queryKey: ['community-price', stationId],
    queryFn: () => apiRequest<StationCommunityPriceResponse>(`/stations/${stationId}/community-price`),
    staleTime: 15_000,
  });

  const voteMutation = useMutation({
    mutationFn: (payload: {
      fuel_code: FuelCode;
      agrees_with_mem?: boolean;
      price_gtq_gallon?: number;
    }) =>
      apiRequest<VoteResponse>(`/stations/${stationId}/community-votes`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (data, variables) => {
      qc.setQueryData(['community-price', stationId], data.community_price);
      setCustomFuel(null);
      setCustomPrice('');
      setFeedback({
        fuel: variables.fuel_code,
        type: 'ok',
        text: data.replaced
          ? `Voto actualizado a ${formatGtq(data.vote_price_gtq_gallon)}.`
          : `Voto registrado (${formatGtq(data.vote_price_gtq_gallon)}).`,
      });
    },
    onError: (err: Error, variables) => {
      setFeedback({
        fuel: variables.fuel_code,
        type: 'err',
        text: err.message || 'No se pudo registrar tu voto.',
      });
    },
  });

  function handleCustomSubmit(e: FormEvent, fuelCode: FuelCode) {
    e.preventDefault();
    setFeedback(null);
    const normalized = customPrice.replace(',', '.').trim();
    const num = Number(normalized);
    if (!Number.isFinite(num) || num < 5 || num > 150) {
      setFeedback({
        fuel: fuelCode,
        type: 'err',
        text: 'Ingresa un precio válido entre Q5.00 y Q150.00.',
      });
      return;
    }
    voteMutation.mutate({
      fuel_code: fuelCode,
      price_gtq_gallon: Number(num.toFixed(2)),
    });
  }

  return (
    <section
      aria-label="Precio de la comunidad"
      className="rounded-xl border border-[#E2E6EA] bg-[#FAFBFC] p-3 text-xs space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
          <h4 className="text-[11px] font-bold text-[#0F172A]">Precio de la comunidad</h4>
        </div>
        <span className="text-[10px] text-[#64748B]">Anónimo · sin registro</span>
      </div>

      {query.isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl bg-white" />
          ))}
        </div>
      ) : query.isError ? (
        <p className="rounded-lg bg-white p-2.5 text-[11px] text-[#991B1B]">
          No se pudieron cargar los votos comunitarios en este momento.
        </p>
      ) : query.data ? (
        <div className="space-y-2.5">
          {FUEL_ORDER.map(({ code, label }) => {
            const fuel = query.data.fuels[code];
            const deltaText = formatDeltaOnly(fuel.delta_vs_mem_gtq);
            const isCustomOpen = customFuel === code;
            const isBusy =
              voteMutation.isPending && voteMutation.variables?.fuel_code === code;
            const agreedWithMem =
              fuel.my_vote_price_gtq_gallon !== null &&
              fuel.mem_price_gtq_gallon !== null &&
              Math.abs(fuel.my_vote_price_gtq_gallon - fuel.mem_price_gtq_gallon) < 0.005;
            const fuelFeedback = feedback?.fuel === code ? feedback : null;

            return (
              <div
                key={code}
                className="rounded-xl border border-[#E2E6EA] bg-white p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-[#0F172A]">{label}</span>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wide ${
                          fuel.display_source === 'COMUNIDAD'
                            ? 'border-[#0369A1]/25 bg-[#E0F2FE] text-[#0369A1]'
                            : 'border-[#1D4ED8]/20 bg-[#EFF6FF] text-[#1D4ED8]'
                        }`}
                      >
                        {fuel.display_source}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#64748B]">
                      Ref. MEM: {formatGtq(fuel.mem_price_gtq_gallon)}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="font-mono text-base font-bold tabular-nums text-[#0F172A]">
                      {formatGtq(fuel.display_price_gtq_gallon)}
                    </div>
                    {fuel.has_consensus && deltaText && (
                      <div
                        className={`font-mono text-[10px] font-semibold tabular-nums ${
                          (fuel.delta_vs_mem_gtq ?? 0) > 0
                            ? 'text-[#991B1B]'
                            : (fuel.delta_vs_mem_gtq ?? 0) < 0
                              ? 'text-[#1D4ED8]'
                              : 'text-[#475569]'
                        }`}
                      >
                        {deltaText} vs. MEM
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-[#475569]">
                  <span className="font-medium">{buildConsensusStatusLine(fuel)}</span>
                  {fuel.my_vote_price_gtq_gallon !== null && (
                    <span className="font-mono text-[10px] font-semibold text-[#1D4ED8]">
                      Tu voto: {formatGtq(fuel.my_vote_price_gtq_gallon)}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  <button
                    type="button"
                    disabled={isBusy || fuel.mem_price_gtq_gallon === null}
                    onClick={() => {
                      setFeedback(null);
                      setCustomFuel(null);
                      voteMutation.mutate({
                        fuel_code: code,
                        agrees_with_mem: true,
                      });
                    }}
                    className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border px-2 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                      agreedWithMem
                        ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'border-[#CBD2D9] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {isBusy && voteMutation.variables?.agrees_with_mem ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Check className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
                    )}
                    Sí, es ese
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setFeedback(null);
                      if (isCustomOpen) {
                        setCustomFuel(null);
                        setCustomPrice('');
                      } else {
                        setCustomFuel(code);
                        setCustomPrice(
                          fuel.my_vote_price_gtq_gallon !== null
                            ? fuel.my_vote_price_gtq_gallon.toFixed(2)
                            : fuel.mem_price_gtq_gallon !== null
                              ? fuel.mem_price_gtq_gallon.toFixed(2)
                              : ''
                        );
                      }
                    }}
                    className={`inline-flex min-h-[38px] items-center justify-center rounded-lg border px-2 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                      isCustomOpen
                        ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                        : 'border-[#CBD2D9] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    Pagué otro precio
                  </button>
                </div>

                {isCustomOpen && (
                  <form
                    onSubmit={(e) => handleCustomSubmit(e, code)}
                    className="flex items-center gap-1.5 pt-1"
                  >
                    <div className="relative flex-1">
                      <span className="pointer-events-none absolute left-2.5 top-2 text-xs font-semibold text-[#64748B]">
                        Q
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="5"
                        max="150"
                        required
                        value={customPrice}
                        onChange={(e) => setCustomPrice(e.target.value)}
                        placeholder="Ej. 30.25"
                        aria-label={`Precio que pagaste por galón de ${label}`}
                        className="h-9 w-full rounded-lg border border-[#CBD2D9] bg-white pl-6 pr-2 font-mono text-xs text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isBusy}
                      className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-[#1D4ED8] px-3 text-[11px] font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        'Enviar'
                      )}
                    </button>
                  </form>
                )}

                {fuelFeedback && (
                  <p
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
                      fuelFeedback.type === 'ok'
                        ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'bg-[#FEF2F2] text-[#991B1B]'
                    }`}
                  >
                    {fuelFeedback.text}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      ) : null}

      <p className="border-t border-[#E2E6EA] pt-2 text-[10px] leading-relaxed text-[#64748B]">
        Datos aportados por la comunidad, no son precios oficiales. Idea inspirada en{' '}
        <a
          href="https://gasolinasogt.com"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[#1D4ED8] underline hover:text-[#1E40AF]"
        >
          Gasolinasogt.com
        </a>
        .
      </p>
    </section>
  );
}
