export const config = {
  commit: {
    long: 'H',
    short: 'h'
  },
  tree: {
    long: 'T',
    short: 't'
  },
  author: {
    name: 'an',
    email: 'ae',
    date: {
      key: 'ai',
      type: Date
    }
  },
  committer: {
    name: 'cn',
    email: 'ce',
    date: {
      key: 'ci',
      type: Date
    }
  },
  subject: 's',
  body: 'b'
};

export function map(obj = config, path = [], out = []) {
  for (const [key, value] of Object.entries(obj)) {
    const nextPath = [...path, key];

    if (typeof value === 'string') {
      out.push({ path: nextPath, key: value, type: undefined });
    } else if (value && typeof value === 'object' && typeof value.key === 'string') {
      out.push({ path: nextPath, key: value.key, type: value.type });
    } else if (value && typeof value === 'object') {
      map(value, nextPath, out);
    }
  }
  return out;
}
