import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn as defaultSpawn } from 'node:child_process';
import { PassThrough } from 'node:stream';
import logParser, { parse, fields } from '../src/index.js';
import { parseStream } from '../src/parse.js';

describe('git-log-parser', () => {
  const commits = [];

  before(() => {
    return new Promise((resolve, reject) => {
      parse({
        _: ['--', './test/versioned/*']
      })
      .on('data', (data) => commits.push(data))
      .on('error', reject)
      .on('end', resolve);
    });
  });

  it('exposes named and default exports', () => {
    assert.equal(logParser.parse, parse);
    assert.equal(logParser.fields, fields);
    assert.ok(fields.commit);
  });

  it('creates a stream of commit objects', () => {
    assert.equal(commits.length, 2);
  });

  it('types dates', () => {
    assert.ok(commits[0].author.date instanceof Date);
    assert.ok(commits[0].committer.date instanceof Date);
  });

  it('emits errors', () => {
    return new Promise((resolve, reject) => {
      parse({
        _: 'causefailure'
      })
      .on('error', (err) => {
        try {
          assert.match(err.message, /^git log failed:/);
          assert.ok(err.message.includes('causefailure'));
          resolve();
        } catch (assertionErr) {
          reject(assertionErr);
        }
      })
      .on('end', () => {
        reject(new Error('Expected stream to fail, but it completed successfully'));
      });
    });
  });

  describe('when git output is cut inside a commit separator', () => {
    const cutCommits = [];
    let replayed = false;

    before(() => {
      return new Promise((resolve, reject) => {
        const spawnWithCutOutput = (command, args, options) => {
          // A pipe read can end anywhere, e.g. between ==END== and its newline.
          const child = defaultSpawn(command, args, options);
          const output = execFileSync(command, args, options).toString();
          assert.ok(output.includes('==END==\n'));

          const cut = output.indexOf('==END==\n') + '==END=='.length;
          const stdout = new PassThrough();
          stdout.write(output.slice(0, cut));
          setTimeout(() => {
            stdout.end(output.slice(cut));
          }, 10);

          child.stdout.resume();
          child.stdout = stdout;
          replayed = true;
          return child;
        };

        parseStream(
          { _: ['--', './test/versioned/*'] },
          undefined,
          spawnWithCutOutput
        )
        .on('data', (data) => cutCommits.push(data))
        .on('error', reject)
        .on('end', resolve);
      });
    });

    it('keeps every commit', () => {
      assert.equal(replayed, true);
      assert.equal(cutCommits.length, 2);
    });
  });
});
