import test from 'node:test'
import { createContext, runInContext } from 'node:vm'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { findRepeats, removeRepeats } from './repeats.mjs'

const rule = 'Return one paragraph and give a source for each factual claim.'
const marker = '```'
const run = (args, input = '') => spawnSync(process.execPath, [
  fileURLToPath(new URL('./cli.mjs', import.meta.url)), ...args
], { input, encoding: 'utf8' })

test('reports source and repeat locations without text', () => {
  const text = [rule, rule, rule].join('\n\n')
  const found = findRepeats(text)
  assert.deepEqual(found.map(m => [m.firstLine, m.line, m.endLine]), [[1, 3, 3], [1, 5, 5]])
  for (const m of found) {
    assert.equal(text.slice(m.start, m.end), rule)
    assert.equal(text.slice(m.removeFrom, m.start), '\n\n')
    assert.ok(Object.values(m).every(Number.isInteger))
  }
})

test('no default edits and no removal of originals or non-matches', () => {
  const text = [rule, 'Closing note.', rule].join('\n\n')
  assert.equal(removeRepeats(text), text)
  assert.equal(removeRepeats(text, [1, 3, 99]), text)
  assert.equal(removeRepeats(text, [5]), rule + '\n\nClosing note.')
})

test('selective and adjacent removals preserve unselected separators', () => {
  const text = [rule, rule, rule, 'Done'].join('\r\n\t\r\n') + '\r\n'
  assert.equal(removeRepeats(text, [3]), [rule, rule, 'Done'].join('\r\n\t\r\n') + '\r\n')
  assert.equal(removeRepeats(text, new Set([3, 5])), rule + '\r\n\t\r\nDone\r\n')
})

test('handles LF, CRLF and CR, including mixed multiline paragraphs', () => {
  const text = rule + '\r\nSecond line.\r\n\r\n' + rule + '\nSecond line.\r\r' + rule + '\rSecond line.'
  assert.deepEqual(findRepeats(text).map(m => [m.line, m.endLine]), [[4, 5], [7, 8]])
  assert.equal(removeRepeats(text, [4, 7]), rule + '\r\nSecond line.')
})

test('code examples that look like fences do not close the outer block', () => {
  const code = marker + 'md\n' + marker + 'js\n\n' + rule + '\n\n' + marker
  const text = [rule, code, rule].join('\n\n')
  assert.deepEqual(findRepeats(text).map(m => m.line), [10])
  assert.equal(removeRepeats(text, [6, 10]), rule + '\n\n' + code)
})

test('longer openers, mismatched markers and unclosed code stay protected', () => {
  for (const middle of ['~~~', marker, '    ~~~~', '~~~~ notes']) {
    const text = ['\uFEFF  ~~~~text', rule, middle, rule, '  ~~~~~  ', rule, rule].join('\n\n')
    assert.deepEqual(findRepeats(text).map(m => [m.firstLine, m.line]), [[11, 13]])
  }
  assert.deepEqual(findRepeats([rule, marker, rule, rule].join('\n\n')), [])
})

test('ignores indented code, short labels, empty inputs and partial matches', () => {
  for (const text of ['', '\n\n\r', rule + '\n\n    ' + rule, rule + '\n\n\t' + rule,
    'Yes\n\nYes', rule + '\n\n' + rule + ' More.', rule + '\n\n' + rule.toUpperCase()]) {
    assert.deepEqual(findRepeats(text), [])
  }
  assert.equal(findRepeats(' Yes \n\nYes', { minLength: 3 }).length, 1)
})

test('counts Unicode code points while preserving JavaScript slice offsets', () => {
  const part = '🌱'.repeat(47)
  assert.deepEqual(findRepeats(part + '\n\n' + part), [])
  const full = part + '本'
  const text = full + '\n\n' + full
  assert.equal(findRepeats(text)[0].start, full.length + 2)
  assert.equal(removeRepeats(text, [3]), full)
})

test('rejects invalid thresholds and non-text input', () => {
  for (const minLength of [0, -1, NaN, Infinity, 0.1, '8']) {
    assert.throws(() => findRepeats('A', { minLength }), RangeError)
  }
  assert.throws(() => findRepeats(null), TypeError)
})

test('command line reads piped text, prints locations only, and supports checks', () => {
  const input = [rule, rule].join('\n\n')
  const plain = run([], input)
  assert.equal(plain.status, 0)
  assert.equal(plain.stdout, 'Line 3 repeats line 1.\n')
  const json = run(['--check', '--json', '-'], input)
  assert.equal(json.status, 1)
  assert.deepEqual(JSON.parse(json.stdout), findRepeats(input))
  assert.equal(json.stderr, '')
  assert.equal(run(['--check'], rule).status, 0)
  assert.equal(run(['--min-length', '2', '--check'], 'OK\n\nOK').status, 1)
})

test('never rewrites an input file or prints its name', () => {
  const directory = mkdtempSync(join(tmpdir(), 'promptbudget-test-'))
  try {
    const path = join(directory, 'private-example.md')
    const text = rule + '\r\n\r\n' + rule
    writeFileSync(path, text)
    const result = run(['--', path])
    assert.equal(result.status, 0)
    assert.equal(result.stdout, 'Line 3 repeats line 1.\n')
    assert.equal(readFileSync(path, 'utf8'), text)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

test('invalid flags, missing files and invalid UTF-8 return 2 without echoing input', () => {
  for (const args of [['--bad'], ['--min-length', '0'], ['a', 'b'], ['does-not-exist/private-input.txt']]) {
    const r = run(args)
    assert.equal(r.status, 2)
    assert.equal(r.stdout, '')
    assert.ok(!r.stderr.includes('private-input'))
  }
  assert.equal(run([], Buffer.from([255])).status, 2)
})

test('browser rescans real text without preselecting removals', () => {
  const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8')
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  const nodes = new Map()
  const node = () => ({
    value: '', addEventListener(name, handler) { this[name] = handler },
    append() {}, replaceChildren() {}, setAttribute() {}, focus() {},
    querySelector() { return node() }
  })
  const get = id => {
    if (!nodes.has(id)) nodes.set(id, node())
    return nodes.get(id)
  }
  get('min').value = '48'
  const context = createContext({
    document: {
      getElementById: get, createElement: node, createTextNode: node,
      createDocumentFragment: node, body: node()
    },
    window: node(), setTimeout() {}, clearTimeout() {}
  })
  runInContext(script, context)
  assert.equal(runInContext('chosen.size', context), 2, 'sample is preselected')
  const entry = get('entry')
  const text = [rule, 'An unrelated paragraph.', rule, rule].join('\n\n')
  entry.paste({ clipboardData: { getData: () => text }, preventDefault() {} })
  assert.equal(entry.value, text)
  assert.equal(runInContext('matches.length', context), 2)
  assert.equal(runInContext('chosen.size', context), 0)
  get('all').onclick()
  assert.equal(runInContext('chosen.size', context), 2)
  runInContext('chosen.delete(matches[0].line); render()', context)
  entry.value = text.replace('unrelated', 'updated')
  entry.input()
  assert.equal(runInContext('chosen.size', context), 0)
  get('preview').onclick()
  assert.equal(entry.value, text.replace('unrelated', 'updated'))
  get('original').onclick()
  get('all').onclick()
  get('min').value = '24'
  get('min').onchange()
  assert.equal(runInContext('chosen.size', context), 0)
  get('all').onclick()
  get('apply').onclick()
  assert.equal(entry.value, [rule, 'An updated paragraph.'].join('\n\n'))
  get('undo').onclick()
  assert.equal(entry.value, text.replace('unrelated', 'updated'))
  assert.equal(runInContext('chosen.size', context), 0)
})
