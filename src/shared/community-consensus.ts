/**
 * Lógica pura de consenso comunitario para precios de combustible en FuelGT.
 * - Ventana de vigencia: 3 días.
 * - Tolerancia de coincidencia: Q0.05 (trabajado en centavos enteros para evitar errores float).
 * - Consenso: al menos 3 personas distintas coincidiendo sin empate.
 * - Si hay empate o los votos vencen, se mantiene la referencia oficial del MEM.
 */

import type { FuelCode } from './types.ts';

export const COMMUNITY_CONSENSUS_MIN_VOTES = 3;
export const COMMUNITY_VOTE_WINDOW_DAYS = 3;
export const COMMUNITY_VOTE_WINDOW_MS = COMMUNITY_VOTE_WINDOW_DAYS * 24 * 60 * 60 * 1000;
export const COMMUNITY_PRICE_TOLERANCE_GTQ = 0.05;
export const COMMUNITY_PRICE_TOLERANCE_CENTS = 5;
export const COMMUNITY_MIN_PRICE_GTQ = 5;
export const COMMUNITY_MAX_PRICE_GTQ = 150;
export const COMMUNITY_MAX_MEM_DEVIATION_RATIO = 0.3;

export interface CommunityVoteSample {
  voter_hash: string;
  price_gtq_gallon: number;
  updated_at: string; // ISO 8601
}

export interface CommunityConsensusOptions {
  memPrice: number | null;
  nowMs?: number;
  minVotes?: number;
  windowMs?: number;
  toleranceCents?: number;
}

export interface CommunityClusterSummary {
  representative_price: number;
  vote_count: number;
  center_cents: number;
}

export interface CommunityFuelConsensus {
  fuel_code: FuelCode;
  mem_price_gtq_gallon: number | null;
  display_source: 'MEM' | 'COMUNIDAD';
  display_price_gtq_gallon: number | null;
  delta_vs_mem_gtq: number | null;
  has_consensus: boolean;
  is_tie: boolean;
  tie_prices: number[];
  active_votes_count: number;
  leading_price_gtq_gallon: number | null;
  leading_votes_count: number;
  min_votes_required: number;
  window_days: number;
  tolerance_gtq: number;
  last_vote_at: string | null;
}

function toCents(gtq: number): number {
  return Math.round(gtq * 100);
}

function fromCents(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

/**
 * Evalúa la validez de un precio comunitario frente al rango permitido (Q5–Q150)
 * y la desviación máxima del ±30% respecto al precio de referencia del MEM.
 */
export function validateCommunityPriceAgainstMem(
  price: number,
  memPrice: number | null
): { ok: true; normalizedPrice: number } | { ok: false; code: string; error: string } {
  if (!Number.isFinite(price)) {
    return {
      ok: false,
      code: 'INVALID_PRICE',
      error: 'Ingresa un precio numérico válido en quetzales.',
    };
  }

  const normalizedPrice = Number(price.toFixed(2));

  if (normalizedPrice < COMMUNITY_MIN_PRICE_GTQ || normalizedPrice > COMMUNITY_MAX_PRICE_GTQ) {
    return {
      ok: false,
      code: 'PRICE_OUT_OF_RANGE',
      error: `El precio debe estar entre Q${COMMUNITY_MIN_PRICE_GTQ.toFixed(2)} y Q${COMMUNITY_MAX_PRICE_GTQ.toFixed(2)} por galón.`,
    };
  }

  if (memPrice !== null && Number.isFinite(memPrice) && memPrice > 0) {
    const deviation = Math.abs(normalizedPrice - memPrice) / memPrice;
    if (deviation > COMMUNITY_MAX_MEM_DEVIATION_RATIO + 1e-9) {
      const minAllowed = Number((memPrice * (1 - COMMUNITY_MAX_MEM_DEVIATION_RATIO)).toFixed(2));
      const maxAllowed = Number((memPrice * (1 + COMMUNITY_MAX_MEM_DEVIATION_RATIO)).toFixed(2));
      return {
        ok: false,
        code: 'PRICE_DEVIATION_EXCEEDED',
        error: `El precio se aleja más de 30% de la referencia MEM (Q${memPrice.toFixed(2)}). Rango aceptado: Q${minAllowed.toFixed(2)} – Q${maxAllowed.toFixed(2)}.`,
      };
    }
  }

  return { ok: true, normalizedPrice };
}

/**
 * Encuentra clústeres disjuntos de votos dentro de ±toleranceCents usando
 * búsqueda greedy determinista (mayor cantidad de votantes distintos primero).
 * Si dos grupos disjuntos empatan en el máximo conteo, se reporta empate y no hay consenso.
 */
function findTopDisjointClusters(
  votes: Array<{ voter_hash: string; cents: number }>,
  toleranceCents: number
): CommunityClusterSummary[] {
  const uniqueCenters = Array.from(new Set(votes.map((v) => v.cents))).sort((a, b) => a - b);

  const buildBestCluster = (pool: Array<{ voter_hash: string; cents: number }>): {
    cluster: CommunityClusterSummary;
    remaining: Array<{ voter_hash: string; cents: number }>;
  } | null => {
    if (pool.length === 0) return null;

    let bestCenter = pool[0].cents;
    let bestMembers: Array<{ voter_hash: string; cents: number }> = [];

    for (const center of uniqueCenters) {
      const members = pool.filter((v) => Math.abs(v.cents - center) <= toleranceCents);
      if (members.length > bestMembers.length) {
        bestMembers = members;
        bestCenter = center;
      }
    }

    if (bestMembers.length === 0) return null;

    const avgCents = Math.round(
      bestMembers.reduce((sum, m) => sum + m.cents, 0) / bestMembers.length
    );
    const memberSet = new Set(bestMembers.map((m) => m.voter_hash));

    return {
      cluster: {
        representative_price: fromCents(avgCents),
        vote_count: bestMembers.length,
        center_cents: bestCenter,
      },
      remaining: pool.filter((v) => !memberSet.has(v.voter_hash)),
    };
  };

  const results: CommunityClusterSummary[] = [];
  let remaining = [...votes];

  // Buscar todos los clústeres empatados en el máximo tamaño o el segundo mejor para detectar empates exactos
  let maxSize = 0;
  for (let i = 0; i < 6 && remaining.length > 0; i++) {
    const found = buildBestCluster(remaining);
    if (!found) break;
    if (i === 0) {
      maxSize = found.cluster.vote_count;
      results.push(found.cluster);
    } else if (found.cluster.vote_count === maxSize) {
      results.push(found.cluster);
    } else {
      break;
    }
    remaining = found.remaining;
  }

  return results;
}

/**
 * Función pura que calcula el estado de consenso comunitario para un combustible
 * de una estación específica a partir de los votos almacenados.
 */
export function computeCommunityFuelConsensus(
  fuelCode: FuelCode,
  votes: CommunityVoteSample[],
  options: CommunityConsensusOptions
): CommunityFuelConsensus {
  const nowMs = options.nowMs ?? Date.now();
  const minVotes = options.minVotes ?? COMMUNITY_CONSENSUS_MIN_VOTES;
  const windowMs = options.windowMs ?? COMMUNITY_VOTE_WINDOW_MS;
  const toleranceCents = options.toleranceCents ?? COMMUNITY_PRICE_TOLERANCE_CENTS;
  const memPrice =
    options.memPrice !== null && Number.isFinite(options.memPrice)
      ? Number(options.memPrice.toFixed(2))
      : null;

  // 1. Filtrar votos vencidos (> 3 días) y deduplicar por votante (gana el más reciente)
  const latestByVoter = new Map<string, { voter_hash: string; cents: number; ts: number; iso: string }>();

  for (const vote of votes) {
    const ts = Date.parse(vote.updated_at);
    if (Number.isNaN(ts)) continue;
    if (nowMs - ts > windowMs) continue;
    if (!Number.isFinite(vote.price_gtq_gallon)) continue;

    const existing = latestByVoter.get(vote.voter_hash);
    if (!existing || ts >= existing.ts) {
      latestByVoter.set(vote.voter_hash, {
        voter_hash: vote.voter_hash,
        cents: toCents(vote.price_gtq_gallon),
        ts,
        iso: vote.updated_at,
      });
    }
  }

  const activeVotes = Array.from(latestByVoter.values());
  const lastVoteAt =
    activeVotes.length > 0
      ? activeVotes.reduce((latest, cur) => (cur.ts > latest.ts ? cur : latest)).iso
      : null;

  if (activeVotes.length === 0) {
    return {
      fuel_code: fuelCode,
      mem_price_gtq_gallon: memPrice,
      display_source: 'MEM',
      display_price_gtq_gallon: memPrice,
      delta_vs_mem_gtq: null,
      has_consensus: false,
      is_tie: false,
      tie_prices: [],
      active_votes_count: 0,
      leading_price_gtq_gallon: null,
      leading_votes_count: 0,
      min_votes_required: minVotes,
      window_days: Math.round(windowMs / (24 * 60 * 60 * 1000)),
      tolerance_gtq: fromCents(toleranceCents),
      last_vote_at: null,
    };
  }

  // 2. Agrupar coincidencias dentro de ±Q0.05 y detectar empates
  const topClusters = findTopDisjointClusters(activeVotes, toleranceCents);
  const topCluster = topClusters[0];
  const isTie = topClusters.length > 1;
  const hasConsensus = !isTie && topCluster.vote_count >= minVotes;

  const displaySource: 'MEM' | 'COMUNIDAD' = hasConsensus ? 'COMUNIDAD' : 'MEM';
  const displayPrice = hasConsensus ? topCluster.representative_price : memPrice;
  const deltaVsMem =
    hasConsensus && memPrice !== null
      ? Number((topCluster.representative_price - memPrice).toFixed(2))
      : null;

  return {
    fuel_code: fuelCode,
    mem_price_gtq_gallon: memPrice,
    display_source: displaySource,
    display_price_gtq_gallon: displayPrice,
    delta_vs_mem_gtq: deltaVsMem,
    has_consensus: hasConsensus,
    is_tie: isTie,
    tie_prices: isTie ? topClusters.map((c) => c.representative_price).sort((a, b) => a - b) : [],
    active_votes_count: activeVotes.length,
    leading_price_gtq_gallon: isTie ? null : topCluster.representative_price,
    leading_votes_count: topCluster.vote_count,
    min_votes_required: minVotes,
    window_days: Math.round(windowMs / (24 * 60 * 60 * 1000)),
    tolerance_gtq: fromCents(toleranceCents),
    last_vote_at: lastVoteAt,
  };
}
