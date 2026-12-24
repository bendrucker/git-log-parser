import { spawn as defaultSpawn } from 'node:child_process';
import { Readable } from 'node:stream';
import fwd from 'spawn-error-forwarder';
import argvFormatter from 'argv-formatter';
import * as fields from './fields.js';
import { FIELD, parseRecord } from './record.js';

const toArgv = argvFormatter.format;

const END = '==END==\n';

function format(fieldMap) {
  return fieldMap.map((field) => '%' + field.key)
    .join(FIELD) + END;
}

function log(args, options, spawnImpl) {
  return fwd(spawnImpl('git', ['log'].concat(args), options), (code, stderr) => {
    return new Error('git log failed:\n\n' + stderr);
  }).stdout;
}

function args(config, fieldMap) {
  return toArgv({ ...config, format: format(fieldMap) });
}

async function* parseCommits(source, fieldMap) {
  let buffer = '';

  for await (const chunk of source) {
    buffer += typeof chunk === 'string' ? chunk : chunk.toString('utf8');

    let idx;
    while ((idx = buffer.indexOf(END)) !== -1) {
      const rawRecord = buffer.slice(0, idx);
      buffer = buffer.slice(idx + END.length);
      if (rawRecord) {
        yield parseRecord(rawRecord, fieldMap);
      }
    }
  }

  const tail = buffer.trim();
  if (tail) {
    yield parseRecord(tail, fieldMap);
  }
}

export function parseStream(config = {}, options, spawnImpl = defaultSpawn) {
  const map = fields.map();
  const stdout = log(args(config, map), options, spawnImpl);
  const out = Readable.from(parseCommits(stdout, map), { objectMode: true });

  const onError = (err) => {
    if (!out.destroyed) {
      out.destroy(err);
    }
  };

  stdout.on('error', onError);
  out.once('close', () => {
    stdout.off('error', onError);
  });

  return out;
}
