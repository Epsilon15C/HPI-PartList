import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { migrationFingerprint, matchesMigrationFingerprint } from '../scripts/migration-fingerprint.mjs';

const lf = "begin;\nselect 'Eje Transmisión';\ncommit;\n";
const crlf = lf.replace(/\n/g, '\r\n');
const legacyHash = text => createHash('sha256').update(text).digest('hex');

test('new migration fingerprints are stable across Windows and Unix line endings', () => {
  assert.equal(migrationFingerprint(crlf), migrationFingerprint(lf));
  assert.equal(migrationFingerprint(lf), legacyHash(lf));
});

test('existing raw LF and CRLF fingerprints remain accepted in either editor format', () => {
  for (const stored of [legacyHash(lf), legacyHash(crlf)]) {
    assert.equal(matchesMigrationFingerprint(lf, stored), true);
    assert.equal(matchesMigrationFingerprint(crlf, stored), true);
  }
});

test('real changes to SQL still reject an applied migration', () => {
  for (const stored of [legacyHash(lf), legacyHash(crlf)]) {
    for (const changed of [lf.replace('Transmisión', 'Motor'), lf+'select 1;\n', lf.replace('select', ' select')]) {
      assert.equal(matchesMigrationFingerprint(changed, stored), false);
    }
  }
});
