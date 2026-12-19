export interface ValidationOutcome {
  valid: boolean;
  error?: string;
}

/**
 * Rango defensivo para precios de combustible en Guatemala (Q/galón).
 * Rechaza valores negativos, nulos, ceros o errores de captura extremos.
 */
export function validatePriceGtqGallon(price: number | null): ValidationOutcome {
  if (price === null || !Number.isFinite(price)) {
    return { valid: false, error: 'Precio inválido o no numérico.' };
  }
  if (price <= 0) {
    return { valid: false, error: 'El precio debe ser mayor a Q0.00.' };
  }
  if (price < 5 || price > 150) {
    return {
      valid: false,
      error: `Precio Q${price.toFixed(2)}/galón fuera de rango operativo permitido (Q5.00 – Q150.00).`,
    };
  }
  return { valid: true };
}
