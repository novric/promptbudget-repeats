# PromptBudget Repeats

Detect copied paragraphs in prompts and Markdown before they reach a model or a documentation build. The command reports line numbers and keeps the text out of the report. It reads a file or standard input and never rewrites your files.

## Try it in your browser

**[Open the live checker](https://novric.github.io/promptbudget-repeats/)** to review the example or paste a prompt. Your text stays in your browser. No sign-in or setup is needed.

For an offline copy, [download the project ZIP](https://github.com/novric/promptbudget-repeats/archive/refs/heads/main.zip), unzip it and open **index.html** in a browser. All the code and the font are in that one file. You can disconnect from the internet.

1. Try the sample or paste text with blank lines between paragraphs.
2. Choose **Show original** or **Show copy** to locate a match. Select only the copies you want to remove. The sample starts selected; your own text starts unselected, and edits reset the selection.
3. **Preview** shows the result. **Copy result** leaves the original intact. **Remove selected** edits the working copy and offers one undo.

The browser version accepts up to 300,000 UTF-16 code units and converts line endings to LF. It does not send or store your text. Your clipboard, device and browser extensions may retain data independently. The sample and the checker work without an account. The GitHub links open an external site.

## Use in a build

The command requires Node.js 20 or later. To install the pinned release in another project and check a document, run

```sh
npm install --save-dev https://github.com/novric/promptbudget-repeats/archive/refs/tags/v1.0.0.tar.gz
npx promptbudget-repeats --check prompt.md
```

The package has no runtime dependencies. The first command downloads it from GitHub. The checker then runs locally. Start with a reporting run without `--check` if your prompts intentionally repeat instructions.

## Command-line example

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

The checker is available under the [MIT license](LICENSE). The browser page includes Figtree under the SIL Open Font License 1.1. The font notice and license are embedded in the HTML.
