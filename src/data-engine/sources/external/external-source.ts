/**
 * Conector de fuentes externas / reportes comunitarios.
 * Todo registro externo requiere verificación explícita antes de publicarse.
 */

export const EXTERNAL_SOURCE_POLICY = {
  requiresReview: true,
  allowSelfApproval: false,
  acceptedEvidenceSchemes: ['https:', 'http:'] as const,
};
