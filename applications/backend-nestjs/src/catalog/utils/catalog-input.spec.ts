import { describe, expect, it } from 'vitest';
import {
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
