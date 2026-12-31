#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { findRepeats } from './repeats.mjs'

const usage = [
  'Usage: promptbudget-repeats [--json] [--check] [--min-length N] [file | -]',
  'Read a UTF-8 file or piped text. Report positions only. Files stay unchanged.',
  '  --json          Print an array of locations as JSON.',
  '  --check         Exit with status 1 if repeats are present.',
  '  --min-length N  Minimum paragraph length in Unicode code points (default 48).',
  '  --              Treat the next argument as the file path.',
  '  --help          Show this help.'
].join('\n')

function main(args) {
  let json = false
  let check = false
  let literal = false
  let file
  let minLength = 48
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (!literal && arg === '--') { literal = true; continue }
    if (!literal && (arg === '--help' || arg === '-h')) { console.log(usage); return 0 }
    if (!literal && arg === '--json') { json = true; continue }
    if (!literal && arg === '--check') { check = true; continue }
    if (!literal && arg === '--min-length') {
      const value = args[++i]
      if (!/^[1-9][0-9]*$/.test(value) || !Number.isSafeInteger(Number(value))) {
        throw new Error('Use a positive whole number for --min-length.')
      }
      minLength = Number(value)
      continue
    }
    if (!literal && arg.startsWith('-') && arg !== '-') throw new Error('Unknown option. Try --help.')
    if (file !== undefined) throw new Error('Please check one file at a time.')
    file = arg
  }
  if (file === undefined && (literal || process.stdin.isTTY)) throw new Error(usage)
  let text
  try {
    const data = readFileSync(file === undefined || file === '-' ? 0 : file)
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(data)
  } catch {
    throw new Error('Could not read this input as UTF-8 text.')
  }
  const matches = findRepeats(text, { minLength })
  if (json) console.log(JSON.stringify(matches))
  else if (!matches.length) console.log('No repeated paragraphs found.')
  else for (const { firstLine, line, endLine } of matches) {
    const where = line === endLine ? 'Line ' + line : 'Lines ' + line + '–' + endLine
    console.log(where + ' repeats line ' + firstLine + '.')
  }
  return (check && matches.length) ? 1 : 0
}

try { process.exitCode = main(process.argv.slice(2)) }
catch (error) {
  console.error(error.message)
  process.exitCode = 2
}
