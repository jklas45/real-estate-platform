import { EMPTY_FILTERS, hasActiveFilters, parseFilters, toQueryString, validateFilters } from './filters';

describe('parseFilters', () => {
  it('reads known params from a query string', () => {
    expect(parseFilters('?q=Pasadena&minPrice=100&maxPrice=900&propertyType=condo')).toEqual({
      q: 'Pasadena',
      minPrice: '100',
      maxPrice: '900',
      propertyType: 'condo',
    });
  });

  it('falls back to defaults for missing or unknown values', () => {
    expect(parseFilters('')).toEqual(EMPTY_FILTERS);
    expect(parseFilters('?propertyType=castle').propertyType).toBe('all');
  });

  it('caps keyword length', () => {
    expect(parseFilters(`?q=${'a'.repeat(500)}`).q).toHaveLength(100);
  });
});

describe('validateFilters', () => {
  it('accepts empty and whole-dollar values', () => {
    expect(validateFilters(EMPTY_FILTERS)).toEqual({});
    expect(validateFilters({ ...EMPTY_FILTERS, minPrice: '0', maxPrice: ' 900000 ' })).toEqual({});
  });

  it.each(['abc', '-1', '1.5', '1,000', '100000001'])('rejects minPrice %p', (v) => {
    expect(validateFilters({ ...EMPTY_FILTERS, minPrice: v }).minPrice).toMatch(/Minimum price must be/);
  });

  it('rejects max below min', () => {
    expect(validateFilters({ ...EMPTY_FILTERS, minPrice: '10', maxPrice: '5' }).maxPrice).toMatch(
      /greater than or equal/,
    );
  });
});

describe('toQueryString', () => {
  it('omits empty values and "all"', () => {
    expect(toQueryString(EMPTY_FILTERS)).toBe('');
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
  });

  it('round-trips through parseFilters', () => {
    const draft = { q: 'Long Beach', minPrice: '1', maxPrice: '2', propertyType: 'townhouse' as const };
    expect(parseFilters(`?${toQueryString(draft)}`)).toEqual(draft);
  });

  it('trims the keyword', () => {
    expect(toQueryString({ ...EMPTY_FILTERS, q: '  loft ' })).toBe('q=loft');
  });
});
