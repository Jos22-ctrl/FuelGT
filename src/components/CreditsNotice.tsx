import { ChevronDown, ExternalLink, Heart } from 'lucide-react';

interface CreditItem {
  nombre: string;
  href: string;
  descripcion: string;
}

const CREDITS: readonly CreditItem[] = [
  {
    nombre: 'Ministerio de Energía y Minas (MEM — DGH)',
    href: 'https://www.mem.gob.gt',
    descripcion: 'precios de referencia de combustibles',
  },
  {
    nombre: 'Colaboradores de OpenStreetMap',
    href: 'https://www.openstreetmap.org/copyright',
    descripcion: 'datos y mapas (licencia ODbL)',
  },
  {
    nombre: 'Leaflet',
    href: 'https://leafletjs.com',
    descripcion: 'librería de mapas',
  },
  {
    nombre: 'Gasolinasogt.com',
    href: 'https://www.gasolinasogt.com',
    descripcion: 'inspiración para la idea de reportar cuánto se pagó',
  },
  {
    nombre: 'Google AI Studio (Gemini)',
    href: 'https://aistudio.google.com',
    descripcion: 'herramienta usada para desarrollar esta página',
  },
];

export function CreditsNotice() {
  return (
    <details
      id="creditos-aviso"
      className="group mt-8 scroll-mt-20 overflow-hidden rounded-xl border border-[#E2E6EA] bg-white text-xs text-[#475569] shadow-xs"
    >
      <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-medium text-[#0F172A] select-none transition-colors active:bg-[#EFF6FF] hover:bg-[#FAFBFC] [&::-webkit-details-marker]:hidden">
        <span className="inline-flex min-w-0 items-center gap-2.5">
          <Heart className="h-4 w-4 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
          <span className="truncate sm:whitespace-normal">
            Proyecto sin fines de lucro · Créditos y fuentes
          </span>
        </span>
        <ChevronDown
          className="h-4 w-4 shrink-0 text-[#64748B] transition-transform duration-200 group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>

      <div className="space-y-3 border-t border-[#E2E6EA] px-4 py-3.5 leading-relaxed">
        <p>
          FuelGT es un proyecto gratuito y no busca ganancia monetaria. Se hace para que la gente
          pueda consultar y comparar precios de combustible de forma clara. Damos créditos a quienes
          hicieron posible esta página:
        </p>

        <ul className="space-y-2.5 pl-4 list-disc marker:text-[#94A3B8]">
          {CREDITS.map((item) => (
            <li key={item.href} className="break-words">
              <a
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-wrap items-center gap-1 font-semibold text-[#1D4ED8] hover:underline"
              >
                <span>{item.nombre}</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
              {' — '}
              <span>{item.descripcion}</span>
            </li>
          ))}
        </ul>

        <p className="text-[11px] leading-relaxed text-[#64748B]">
          FuelGT no es un sitio oficial del MEM ni de ninguna gasolinera. Los precios de la
          comunidad son aportes de personas y pueden variar; confirma siempre en la bomba. Las
          marcas y logos pertenecen a sus respectivos dueños.
        </p>
      </div>
    </details>
  );
}
