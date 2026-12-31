// Indices use UTF-16 offsets so text.slice(start, end) works in browsers and Node.
function marker(line) {
  return /^ {0,3}(`{3,}|~{3,})(.*)$/su.exec(line)
}

/**
 * Locate repeated paragraphs without returning any of the original text.
 * Repetitions and their originals must be outside fenced code. The returned
 * line numbers start at one. A paragraph includes all its nonblank lines.
 */
export function findRepeats(text, { minLength = 48 } = {}) {
  if (typeof text !== 'string') throw new TypeError('Expected a string')
  if (!Number.isSafeInteger(minLength) || minLength < 1) {
    throw new RangeError('minLength must be a positive safe integer')
  }

  const originals = new Map()
  const matches = []
  let block = null
  let fence = ''
  let previousEnd = 0
  let lineNumber = 0

  function finish() {
    if (!block) return
    const { line, endLine, start, end, protectedText } = block
    if (!protectedText) {
      const key = text.slice(start, end).trim().replace(/\r\n?/g, '\n')
      // Stop counting as soon as the threshold is reached, even on long lines.
      let length = 0
      for (const _ of key) {
        if (++length === minLength) break
      }
      if (length >= minLength) {
        const firstLine = originals.get(key)
        if (firstLine === undefined) originals.set(key, line)
        else matches.push({ firstLine, line, endLine, start, end, removeFrom: previousEnd })
      }
    }
    previousEnd = end
    block = null
  }

  for (const match of text.matchAll(/([^\r\n]*)(?:\r\n?|\n|$)/g)) {
    lineNumber++
    const raw = match[1]
    const line = (lineNumber === 1 && raw.charCodeAt(0) === 0xfeff) ? raw.slice(1) : raw
    if (/^[ \t]*$/.test(line)) {
      finish()
      continue
    }
    if (!block) block = { line: lineNumber, start: match.index, protectedText: false }
    block.end = match.index + raw.length
    block.endLine = lineNumber

    const token = marker(line)
    if (fence) {
      block.protectedText = true
      // A string like "```js" inside an example cannot close its outer fence.
      if (token && token[1].startsWith(fence) && /^[ \t]*$/.test(token[2])) fence = ''
    } else if (token && !(token[1][0] === '`' && token[2].includes('`'))) {
      fence = token[1]
      block.protectedText = true
    } else if (/^(?: {4}| {0,3}\t)/.test(line)) {
      // Be conservative with indented code and deeply nested list content.
      block.protectedText = true
    }
  }
  finish()
  return matches
}

/**
 * Only drop current matches approved by starting line. Keep the first copy,
 * remove the gap before each selected copy and leave other text untouched.
 */
export function removeRepeats(text, selectedLines = [], options) {
  const selected = new Set(selectedLines)
  const parts = []
  let cursor = 0
  for (const match of findRepeats(text, options)) {
    if (!selected.has(match.line)) continue
    parts.push(text.slice(cursor, match.removeFrom))
    cursor = match.end
  }
  parts.push(text.slice(cursor))
  return parts.join('')
}
