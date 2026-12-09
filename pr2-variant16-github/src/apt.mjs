import { gunzipSync } from 'node:zlib';

const GZIP_MAGIC = '1f8b';

export async function fetchIndex(url, request = fetch) {
  const response = await request(url, { signal: AbortSignal.timeout(45_000) });
  if (!response.ok) throw new Error(`индекс: HTTP ${response.status}`);
  const data = Buffer.from(await response.arrayBuffer());
  const gzip = data.subarray(0, 2).toString('hex') === GZIP_MAGIC;
  return parseIndex((gzip ? gunzipSync(data) : data).toString('utf8'));
}

/** Read relevant fields from the Debian control-format Packages index. */
export function parseIndex(text) {
  const index = new Map();
  for (const stanza of text.split(/\r?\n(?:[ \t]*\r?\n)+/u)) {
    const fields = readFields(stanza);
    const name = fields.get('Package');
    const version = fields.get('Version');
    if (!name || !version) continue;
    const records = index.get(name) ?? [];
    records.push({ name, version, fields });
    index.set(name, records);
  }
  if (!index.size) throw new Error('индекс Packages пуст или неверен');
  return index;
}

function readFields(stanza) {
  const fields = new Map();
  let key;
  for (const line of stanza.split(/\r?\n/u)) {
    const match = /^([\w-]+):\s*(.*)$/u.exec(line);
    if (match) {
      key = match[1];
      fields.set(key, match[2]);
    } else if (key && /^[ \t]/u.test(line)) {
      fields.set(key, fields.get(key) + ' ' + line.trim());
    }
  }
  return fields;
}

export function exactPackage(index, name, version) {
  const record = index.get(name)?.find((item) => item.version === version);
  if (!record) throw new Error(`пакет ${name}=${version} отсутствует`);
  return record;
}

export function directGroups(record) {
  return ['Pre-Depends', 'Depends']
    .flatMap((field) => (record.fields.get(field) ?? '').split(','))
    .map((group) => group.trim()).filter(Boolean);
}
