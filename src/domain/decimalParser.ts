export interface DecimalParseResult {
  ok: boolean;
  value?: number;
  error?: string;
}

/**
 * Normaliza pesos escritos con coma o punto decimal (ej. "42,5" o "42.5").
 * Permite 0 para ejercicios con peso corporal; rechaza negativos, vacíos y texto no numérico.
 */
export function parseLocaleDecimal(raw: string): DecimalParseResult {
  const trimmed = raw.trim().replace(/\s+/g, '');
  if (!trimmed) {
    return { ok: false, error: 'Introduce un peso válido (ej. 42,5).' };
  }
  if (trimmed.startsWith('-')) {
    return { ok: false, error: 'El peso no puede ser negativo.' };
  }
  // Acepta dígitos enteros con coma o punto decimal opcional (máx. 2 decimales recomendados)
  if (!/^\d+([.,]\d+)?$/.test(trimmed)) {
    return { ok: false, error: 'Formato inválido. Usa solo números (ej. 40 o 42,5).' };
  }
  const normalized = trimmed.replace(',', '.');
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) {
    return { ok: false, error: 'El peso debe ser un número mayor o igual a 0.' };
  }
  if (num > 600) {
    return { ok: false, error: 'Revisa el peso: parece demasiado elevado (>600 kg).' };
  }
  return { ok: true, value: Math.round(num * 100) / 100 };
}

export function formatKgEs(value: number): string {
  if (!Number.isFinite(value)) return '0 kg';
  const rounded = Math.round(value * 100) / 100;
  return `${rounded.toLocaleString('es-ES', {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 1,
    maximumFractionDigits: 2,
  })} kg`;
}

export function formatNumberEs(value: number, maxDecimals = 1): string {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('es-ES', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
}

export function stepWeight(current: number, delta: number): number {
  const base = Number.isFinite(current) && current >= 0 ? current : 0;
  const next = Math.max(0, Math.round((base + delta) * 100) / 100);
  return next;
}
