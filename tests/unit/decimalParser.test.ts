import { describe, expect, it } from 'vitest';
import { formatKgEs, parseLocaleDecimal, stepWeight } from '../../src/domain/decimalParser';

describe('decimalParser', () => {
  it('parses Spanish comma and dot decimals cleanly', () => {
    expect(parseLocaleDecimal('42,5')).toEqual({ ok: true, value: 42.5 });
    expect(parseLocaleDecimal('42.5')).toEqual({ ok: true, value: 42.5 });
    expect(parseLocaleDecimal(' 40 ')).toEqual({ ok: true, value: 40 });
    expect(parseLocaleDecimal('0')).toEqual({ ok: true, value: 0 });
  });

  it('rejects negative, empty, non-numeric, and absurd weights', () => {
    expect(parseLocaleDecimal('').ok).toBe(false);
    expect(parseLocaleDecimal('-10').ok).toBe(false);
    expect(parseLocaleDecimal('abc').ok).toBe(false);
    expect(parseLocaleDecimal('12,3,4').ok).toBe(false);
    expect(parseLocaleDecimal('900').ok).toBe(false);
  });

  it('steps weights safely without dropping below zero or floating drift', () => {
    expect(stepWeight(40, 1.25)).toBe(41.25);
    expect(stepWeight(0.5, -2.5)).toBe(0);
    expect(formatKgEs(42.5)).toContain('42,5');
  });
});
