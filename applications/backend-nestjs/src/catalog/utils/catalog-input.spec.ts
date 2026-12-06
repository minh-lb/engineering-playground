import { describe, expect, it } from 'vitest';
import {
  categoryListInput,
  productListInput,
  createProductInput,
  price,
  updateCategoryInput,
  updateProductInput,
} from './catalog-input.js';

describe('catalog payloads', () => {
  it('preserves a full decimal(19,2) as a string', () => {
    expect(price('99999999999999999.99')).toBe('99999999999999999.99');
    expect(price('0')).toBe('0.00');
    expect(price('42.1')).toBe('42.10');
  });

  it.each([
    -0.001,
    1,
    '-1',
    '2.001',
    '1e3',
    'NaN',
    '100000000000000000',
    ' 1 ',
    '',
  ])('refuses invalid price %s', (value) => {
    expect(() => price(value)).toThrow('Invalid input');
  });

  it('normalizes SKU and defaults optional fields', () => {
    expect(
      createProductInput({
        categoryId: '00000000-0000-4000-a000-000000000000',
        name: ' Product ',
        sku: ' sku-a ',
        price: '0',
      }),
    ).toEqual({
      categoryId: '00000000-0000-4000-a000-000000000000',
      name: 'Product',
      sku: 'SKU-A',
      price: '0.00',
      description: '',
      status: 'ACTIVE',
    });
    expect(() => updateProductInput({ sku: 'ß' })).toThrow('Invalid input');
  });

  it('rejects unrecognized keys and empty patches', () => {
    expect(() =>
      updateProductInput({ price: '2', id: 'not-editable' }),
    ).toThrow('Invalid input');
    expect(() => updateCategoryInput({})).toThrow('Invalid input');
  });
});

describe('catalog list parameters', () => {
  const defaults = { page: 1, pageSize: 10 };

  it('defaults, trims search, and preserves supported filters', () => {
    expect(categoryListInput({})).toEqual(defaults);
    expect(categoryListInput({ q: '   ', usage: 'WITHOUT_PRODUCTS' })).toEqual({
      ...defaults,
      usage: 'WITHOUT_PRODUCTS',
    });
    expect(
      productListInput({
        page: '1000000',
        pageSize: '50',
        q: '   P_%!   ',
        categoryId: 'ABCDEFAB-0000-4000-A000-000000000000',
        status: 'INACTIVE',
      }),
    ).toEqual({
      page: 1000000,
      pageSize: 50,
      q: 'P_%!',
      categoryId: 'abcdefab-0000-4000-a000-000000000000',
      status: 'INACTIVE',
    });
    expect(productListInput({ q: '😀'.repeat(100) }).q).toBe('😀'.repeat(100));
  });

  it.each([
    { page: '0' },
    { page: '1000001' },
    { pageSize: '51' },
    { page: '1e1' },
    { pageSize: '1.2' },
    { page: ['1', '2'] },
    { q: '😀'.repeat(101) },
    { q: '\0' },
    { q: ['a', 'b'] },
  ])('refuses invalid pagination/search query %j', (query) => {
    expect(() => productListInput(query)).toThrow('Invalid input');
    expect(() => categoryListInput(query)).toThrow('Invalid input');
  });

  it('refuses invalid filters or filters for a different list', () => {
    expect(() => categoryListInput({ usage: 'any' })).toThrow('Invalid input');
    expect(() => categoryListInput({ status: 'ACTIVE' })).toThrow(
      'Invalid input',
    );
    expect(() => productListInput({ status: 'active' })).toThrow(
      'Invalid input',
    );
    expect(() => productListInput({ categoryId: 'foo' })).toThrow(
      'Invalid input',
    );
  });
});
