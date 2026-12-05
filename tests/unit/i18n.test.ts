import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DICT_FOR_TESTS, KEYS } from '../../src/i18n';

test('English and French dictionaries have exactly the same keys', () => {
  assert.deepEqual(Object.keys(DICT_FOR_TESTS.fr).sort(), Object.keys(DICT_FOR_TESTS.en).sort());
});

test('every translation is non-empty', () => {
  for (const key of KEYS) {
    assert.ok((DICT_FOR_TESTS.en[key] ?? '').length > 0, `en ${key}`);
    assert.ok((DICT_FOR_TESTS.fr[key] ?? '').length > 0, `fr ${key}`);
  }
});
