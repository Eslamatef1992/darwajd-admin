import { describe, expect, it } from 'vitest';
import { effectivePrice, fromFils, kwd, toFils } from './format';

describe('format', () => {
  it('shows KWD with 3 decimals', () => {
    expect(kwd('2.9')).toBe('2.900 د.ك');
    expect(kwd(1234.5, false)).toBe('1,234.500');
  });
  it('converts fils exactly', () => {
    expect(toFils('0.1')).toBe(100);
    expect(toFils('3.335')).toBe(3335);
    expect(fromFils(1250)).toBe('1.250');
  });
  it('uses the sale price only when it is lower than the price', () => {
    expect(effectivePrice({ price: '4.500', sale_price: '3.000' })).toBe('3.000');
    expect(effectivePrice({ price: '4.500', sale_price: '0.000' })).toBe('4.500');
    expect(effectivePrice({ price: '4.500', sale_price: null })).toBe('4.500');
    expect(effectivePrice({ price: '4.500', sale_price: '5.000' })).toBe('4.500');
  });
});
