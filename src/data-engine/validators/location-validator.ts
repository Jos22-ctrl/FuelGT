import type { Department, Municipality } from '../../shared/types.ts';
import {
  normalizeLocationText,
  resolveMunicipalityKey,
} from '../normalizers/municipality-normalizer.ts';

export interface ResolvedLocation {
  department: Department | null;
  municipality: Municipality | null;
  error?: string;
}

export function validateAndResolveLocation(
  departmentText: string | null,
  municipalityText: string | null,
  departments: Department[],
  municipalities: Municipality[]
): ResolvedLocation {
  let department: Department | null = null;
  let municipality: Municipality | null = null;

  if (departmentText) {
    const depKey = normalizeLocationText(departmentText);
    department =
      departments.find(
        (d) =>
          normalizeLocationText(d.name) === depKey ||
          d.ine_code === departmentText.trim() ||
          d.slug === depKey.replace(/\s+/g, '-')
      ) ?? null;

    if (!department) {
      return {
        department: null,
        municipality: null,
        error: `Departamento no reconocido en catálogo INE: "${departmentText}".`,
      };
    }
  }

  if (municipalityText) {
    const munKey = resolveMunicipalityKey(municipalityText);
    const pool = department
      ? municipalities.filter((m) => m.department_id === department!.id)
      : municipalities;

    municipality =
      pool.find(
        (m) =>
          normalizeLocationText(m.name) === munKey ||
          m.ine_code === municipalityText.trim() ||
          m.slug === munKey.replace(/\s+/g, '-')
      ) ?? null;

    if (!municipality) {
      return {
        department,
        municipality: null,
        error: `Municipio no reconocido en catálogo INE: "${municipalityText}".`,
      };
    }

    if (!department) {
      department = departments.find((d) => d.id === municipality!.department_id) ?? null;
    }
  }

  return { department, municipality };
}
