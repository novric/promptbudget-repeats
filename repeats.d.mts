export interface RepeatOptions {
  /** Minimum trimmed length in Unicode code points. Defaults to 48. */
  minLength?: number
}
export interface Repeat {
  /** First occurrence, one-based. */
  firstLine: number
  /** First and last line of the repeated paragraph, one-based and inclusive. */
  line: number
  endLine: number
  /** UTF-16 offsets into the original string. The end offset is exclusive. */
  start: number
  end: number
  /** Start of the separator preceding this match. */
  removeFrom: number
}
export declare function findRepeats(text: string, options?: RepeatOptions): Repeat[]
export declare function removeRepeats(
  text: string, selectedLines?: Iterable<number>, options?: RepeatOptions
): string
