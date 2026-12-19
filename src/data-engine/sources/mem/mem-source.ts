/**
 * Conector del Ministerio de Energía y Minas de Guatemala (MEM).
 * Importante: el MEM no expone actualmente una API REST pública verificada para
 * precios semanales por municipio. Este conector documenta la fuente real y
 * procesa documentos oficiales (PDF/Excel/CSV) cargados legítimamente.
 */

export const MEM_SOURCE_METADATA = {
  code: 'mem_dgh_reference',
  institution: 'Ministerio de Energía y Minas de Guatemala (MEM)',
  portalUrl: 'https://www.mem.gob.gt',
  supportedFormats: ['pdf', 'excel', 'csv'] as const,
  automationStatus: 'manual_only' as const,
  hasVerifiedPublicApi: false,
  note:
    'Por respeto a las condiciones de uso y ausencia de una API pública verificada, FuelGT no ejecuta scraping indiscriminado sobre mem.gob.gt. Los boletines oficiales deben descargarse e importarse desde la consola del Data Engine.',
};
