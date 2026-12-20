/**
 * Emblemas vectoriales limpios (sin imágenes externas) para las marcas de
 * gasolineras en Guatemala.
 * - Shell, Texaco, Uno, Puma: logos vectoriales propios.
 * - Don Arturo / Independiente (presencia media o independiente): letra "I".
 * - Marcas no catalogadas / muy pequeñas: letra "G".
 */

interface BrandLogoProps {
  brandId: string;
  size?: number;
  className?: string;
}

export function BrandLogo({ brandId, size = 40, className = '' }: BrandLogoProps) {
  const dimension = `${size}px`;

  if (brandId === 'brand-shell') {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-full border border-[#E2E6EA] bg-white shadow-xs ${className}`}
        style={{ width: dimension, height: dimension }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 36 36" width={size * 0.78} height={size * 0.78} fill="none">
          <path
            d="M18 5C11.2 5 6 10 6 16.5C6 21.8 9.2 26.2 12.6 28.4L14.5 31H21.5L23.4 28.4C26.8 26.2 30 21.8 30 16.5C30 10 24.8 5 18 5Z"
            fill="#FBCE07"
            stroke="#DD1D21"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M18 5.8V29.5" stroke="#DD1D21" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M13 7.5L16.2 28.8" stroke="#DD1D21" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M23 7.5L19.8 28.8" stroke="#DD1D21" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M9.1 11.7L14.4 28" stroke="#DD1D21" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M26.9 11.7L21.6 28" stroke="#DD1D21" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      </span>
    );
  }

  if (brandId === 'brand-texaco') {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-full border-2 border-white bg-[#DC1E26] shadow-xs ${className}`}
        style={{ width: dimension, height: dimension }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 36 36" width={size * 0.8} height={size * 0.8} fill="none">
          <polygon
            points="18,4.5 21.5,14.2 31.8,14.5 23.6,20.8 26.6,30.6 18,24.7 9.4,30.6 12.4,20.8 4.2,14.5 14.5,14.2"
            fill="#FFFFFF"
          />
          <path
            d="M12.8 14.6H23.2V17.4H19.6V24.6H16.4V17.4H12.8V14.6Z"
            fill="#DC1E26"
          />
        </svg>
      </span>
    );
  }

  if (brandId === 'brand-uno') {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-full border-2 border-white bg-[#007A3D] shadow-xs ${className}`}
        style={{ width: dimension, height: dimension }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 36 36" width={size * 0.88} height={size * 0.88} fill="none">
          <path
            d="M7.5 12.5C10.5 8.5 14 7 18 7C22 7 25.5 8.5 28.5 12.5"
            stroke="#FACC15"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <text
            x="18"
            y="22.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            fontWeight="900"
            fontSize="11.2"
            letterSpacing="-0.5"
          >
            UNO
          </text>
          <path
            d="M10.5 26.5H25.5"
            stroke="#EF4444"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </span>
    );
  }

  if (brandId === 'brand-puma') {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-full border-2 border-white bg-[#C8102E] shadow-xs overflow-hidden ${className}`}
        style={{ width: dimension, height: dimension }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 36 36" width={size * 0.92} height={size * 0.92} fill="none">
          <path d="M4 27L22 8H33L15 27H4Z" fill="#007A3D" opacity="0.92" />
          <text
            x="18"
            y="21.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            fontWeight="900"
            fontSize="9.2"
            letterSpacing="0.2"
          >
            PUMA
          </text>
        </svg>
      </span>
    );
  }

  // Presencia media (Don Arturo) o independiente -> "I"
  if (brandId === 'brand-don-arturo' || brandId === 'brand-independiente') {
    const bg = brandId === 'brand-don-arturo' ? '#B45309' : '#475569';
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-full border-2 border-white font-display font-extrabold text-white shadow-xs ${className}`}
        style={{
          width: dimension,
          height: dimension,
          backgroundColor: bg,
          fontSize: `${Math.max(10, Math.round(size * 0.44))}px`,
        }}
        aria-hidden="true"
      >
        I
      </span>
    );
  }

  // Estación muy pequeña / marca no catalogada -> "G"
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full border-2 border-white bg-[#64748B] font-display font-extrabold text-white shadow-xs ${className}`}
      style={{
        width: dimension,
        height: dimension,
        fontSize: `${Math.max(10, Math.round(size * 0.42))}px`,
      }}
      aria-hidden="true"
    >
      G
    </span>
  );
}

/**
 * Devuelve HTML estático y seguro (sin datos de usuario) para los pines Leaflet
 * con el logo oficial de la marca, "I" para presencia media/independiente o "G"
 * para estaciones muy pequeñas.
 */
export function getBrandPinHtml(brandId: string, size: number, isSelected: boolean): string {
  const ring = isSelected ? '3px solid #0F5C4D' : '2px solid #FFFFFF';
  const shadow = isSelected
    ? '0 0 0 2px #FFFFFF, 0 4px 12px rgba(15,23,42,0.42)'
    : '0 2px 8px rgba(15,23,42,0.34)';

  const wrapperStart = `<div style="width:${size}px;height:${size}px;border-radius:9999px;border:${ring};box-shadow:${shadow};display:flex;align-items:center;justify-content:center;overflow:hidden;`;
  const wrapperEnd = `</div>`;

  if (brandId === 'brand-shell') {
    const svgSize = Math.round(size * 0.78);
    return (
      wrapperStart +
      `background:#FFFFFF;">` +
      `<svg viewBox="0 0 36 36" width="${svgSize}" height="${svgSize}" fill="none">` +
      `<path d="M18 5C11.2 5 6 10 6 16.5C6 21.8 9.2 26.2 12.6 28.4L14.5 31H21.5L23.4 28.4C26.8 26.2 30 21.8 30 16.5C30 10 24.8 5 18 5Z" fill="#FBCE07" stroke="#DD1D21" stroke-width="2.1" stroke-linejoin="round"/>` +
      `<path d="M18 5.8V29.5" stroke="#DD1D21" stroke-width="1.6" stroke-linecap="round"/>` +
      `<path d="M13 7.5L16.2 28.8" stroke="#DD1D21" stroke-width="1.4" stroke-linecap="round"/>` +
      `<path d="M23 7.5L19.8 28.8" stroke="#DD1D21" stroke-width="1.4" stroke-linecap="round"/>` +
      `<path d="M9.1 11.7L14.4 28" stroke="#DD1D21" stroke-width="1.3" stroke-linecap="round"/>` +
      `<path d="M26.9 11.7L21.6 28" stroke="#DD1D21" stroke-width="1.3" stroke-linecap="round"/>` +
      `</svg>` +
      wrapperEnd
    );
  }

  if (brandId === 'brand-texaco') {
    const svgSize = Math.round(size * 0.8);
    return (
      wrapperStart +
      `background:#DC1E26;">` +
      `<svg viewBox="0 0 36 36" width="${svgSize}" height="${svgSize}" fill="none">` +
      `<polygon points="18,4.5 21.5,14.2 31.8,14.5 23.6,20.8 26.6,30.6 18,24.7 9.4,30.6 12.4,20.8 4.2,14.5 14.5,14.2" fill="#FFFFFF"/>` +
      `<path d="M12.8 14.6H23.2V17.4H19.6V24.6H16.4V17.4H12.8V14.6Z" fill="#DC1E26"/>` +
      `</svg>` +
      wrapperEnd
    );
  }

  if (brandId === 'brand-uno') {
    const svgSize = Math.round(size * 0.88);
    return (
      wrapperStart +
      `background:#007A3D;">` +
      `<svg viewBox="0 0 36 36" width="${svgSize}" height="${svgSize}" fill="none">` +
      `<path d="M7.5 12.5C10.5 8.5 14 7 18 7C22 7 25.5 8.5 28.5 12.5" stroke="#FACC15" stroke-width="2.4" stroke-linecap="round"/>` +
      `<text x="18" y="22.5" text-anchor="middle" fill="#FFFFFF" font-family="Plus Jakarta Sans,sans-serif" font-weight="900" font-size="11.2" letter-spacing="-0.5">UNO</text>` +
      `<path d="M10.5 26.5H25.5" stroke="#EF4444" stroke-width="2" stroke-linecap="round"/>` +
      `</svg>` +
      wrapperEnd
    );
  }

  if (brandId === 'brand-puma') {
    const svgSize = Math.round(size * 0.92);
    return (
      wrapperStart +
      `background:#C8102E;">` +
      `<svg viewBox="0 0 36 36" width="${svgSize}" height="${svgSize}" fill="none">` +
      `<path d="M4 27L22 8H33L15 27H4Z" fill="#007A3D" opacity="0.92"/>` +
      `<text x="18" y="21.5" text-anchor="middle" fill="#FFFFFF" font-family="Plus Jakarta Sans,sans-serif" font-weight="900" font-size="9.2" letter-spacing="0.2">PUMA</text>` +
      `</svg>` +
      wrapperEnd
    );
  }

  const isMediumOrIndependent =
    brandId === 'brand-don-arturo' || brandId === 'brand-independiente';
  const letter = isMediumOrIndependent ? 'I' : 'G';
  const bg =
    brandId === 'brand-don-arturo'
      ? '#B45309'
      : brandId === 'brand-independiente'
        ? '#475569'
        : '#64748B';
  const fontSize = Math.round(size * 0.44);

  return (
    wrapperStart +
    `background:${bg};color:#FFFFFF;font-family:'Plus Jakarta Sans',sans-serif;font-weight:800;font-size:${fontSize}px;">` +
    letter +
    wrapperEnd
  );
}
