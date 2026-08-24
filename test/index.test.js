import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import { PassThrough } from 'node:stream';
import * as logParser from '../src/index.js';

describe('git-log-parser', () => {
  const commits = [];

  before(() => {
    return new Promise((resolve, reject) => {
      logParser.parse({
        _: ['--', './test/versioned/*']
      })
      .on('data', (data) => commits.push(data))
      .on('error', reject)
      .on('end', resolve);
    });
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
      logParser.parse({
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
    const originalSpawn = childProcess.spawn;
    const cutCommits = [];
    let replayed = false;
    let parser = logParser;

    before(async () => {
      // A pipe read can end anywhere, e.g. between ==END== and its newline.
      childProcess.spawn = (command, args, options) => {
        const child = originalSpawn.call(childProcess, command, args, options);
        const output = childProcess.execFileSync(command, args, options).toString();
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

      // Cache-bust in case ../src/index.js bound spawn at module evaluation time.
      parser = await import(`../src/index.js?cut-separator=${Date.now()}`);

      return new Promise((resolve, reject) => {
        parser.parse({
          _: ['--', './test/versioned/*']
        })
        .on('data', (data) => cutCommits.push(data))
        .on('error', reject)
        .on('end', resolve);
      });
    });

    after(() => {
      childProcess.spawn = originalSpawn;
    });

    it('keeps every commit', () => {
      assert.equal(replayed, true);
      assert.equal(cutCommits.length, 2);
    });
  });
});
