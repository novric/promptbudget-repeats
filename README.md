# PromptBudget Repeats

Detect copied paragraphs in prompts and Markdown before they reach a model or a documentation build. The command reports line numbers and keeps the text out of the report. It reads a file or standard input and never rewrites your files.

Runs locally with Node.js 20 or later. The JavaScript module also works in modern browsers. No dependencies, network calls or API keys.

## Try it

From the project folder, run this example in a terminal.

```sh
printf 'Include sources.\n\nInclude sources.\n' | node cli.mjs --min-length 12
```

```text
Line 3 repeats line 1.
```

To check a file or use the checker in a build, run one of these commands.

```sh
node cli.mjs prompt.md
node cli.mjs --json prompt.md
node cli.mjs --check prompt.md
```

By default the command exits with 0 after a successful scan. With `--check`, a match returns 1. Input and usage errors return 2. JSON output is an array of numeric locations. Keep in mind that line numbers and offsets can still reveal the length and structure of a document.

## Use in an editor

Import the single file `repeats.mjs`. Keep the input unchanged between review and removal. If the user makes an edit, scan again and ask them to review the new matches.

```js
import { findRepeats, removeRepeats } from './repeats.mjs'

const text = 'Include sources.\n\nInclude sources.\n'
const options = { minLength: 12 }
const matches = findRepeats(text, options)
console.log(matches.map(m => [m.line, m.firstLine])) // [[3, 1]]

// After a reader selects line 3, create a new string.
const edited = removeRepeats(text, [3], options)
// 'Include sources.\n'
```

Each match gives the original paragraph’s `firstLine` and the copy’s `line` and `endLine`. These are one-based and inclusive. To highlight a copy, use `text.slice(match.start, match.end)`. Both offsets count UTF-16 code units. The exclusive end omits the trailing line break. The `removeFrom` offset includes the blank space separating the copy from the previous paragraph.

Removal always rescans. It drops only repeated paragraphs whose starting lines you select, along with their preceding separators. The first occurrence stays in place. Omitting the selection leaves the string unchanged.

## Matching rules

- A blank line separates paragraphs. Blank lines can contain spaces or tabs.
- The default minimum is 48 Unicode code points after trimming outer whitespace and normalizing line endings. Matching is case-sensitive. Interior whitespace matters.
- LF, CRLF and CR are supported. The remaining text keeps its original line endings.
- A paragraph touching a backtick or tilde code fence is skipped. Indented code is also skipped conservatively. An unclosed fence protects everything that follows it.
- This is a plain-text scanner. Nested Markdown containers such as blockquotes and lists, raw HTML, and language syntax can be ambiguous. Review matches before removing deliberate repetition.

## Tests and contributions

Run `node --test repeats.test.mjs`. For a bug report, provide a small synthetic sample, the expected line numbers and the actual result. Keep private prompts, logs and keys out of reports. When proposing a change, add a focused test that demonstrates the behavior.

## License

[MIT](LICENSE)
