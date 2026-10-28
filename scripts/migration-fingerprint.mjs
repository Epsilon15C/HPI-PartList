import { createHash } from 'node:crypto';

const hash = text => createHash('sha256').update(text).digest('hex');
const unixLines = sql => sql.replace(/\r\n/g, '\n');

// Editors and Git on Windows may convert LF to CRLF without changing the SQL.
export function migrationFingerprint(sql) {
  return hash(unixLines(sql));
}

export function matchesMigrationFingerprint(sql, appliedSha) {
  const normalized = unixLines(sql);
  // Keep compatibility with fingerprints recorded before line normalization.
  return [hash(sql), hash(normalized), hash(normalized.replace(/\n/g, '\r\n'))].includes(appliedSha);
}
