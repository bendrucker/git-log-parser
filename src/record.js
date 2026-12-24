export const FIELD = '==FIELD==';

function setByPath(target, path, value) {
  const keys = Array.isArray(path) ? path : String(path).split('.');
  let curr = target;
  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];
    curr = curr[key] ??= {};
  }
  curr[keys[keys.length - 1]] = value;
}

export function parseRecord(rawRecord, fieldMap) {
  const values = rawRecord.split(FIELD);
  const record = {};
  fieldMap.forEach((field, i) => {
    const raw = values[i];
    const value = field.type ? new field.type(raw) : raw;
    setByPath(record, field.path, value);
  });
  return record;
}
