# Notes

## Algorithm

- Read the whole input file once (`/input/<id>.in` -> `/output/<id>.out`;
  argv file pair or stdin/stdout as local fallbacks).
- Per line: native `Buffer.indexOf(10)` finds the line end (a CR before it
  is dropped), then one byte scan collects digits into a reused 32-byte
  scratch, tracks a single leading `+`, skips noise (space, tab, `-`, `.`,
  `/`, `(`, `)`), and stops at the first letter or `#`, whose tail must be
  an exact extension (`x` / `ext` / `ext.` / `extension` / `#`, any letter
  case, blanks, 1-6 digits, blanks, end) or the line is INVALID.
- Any bad character, second or misplaced `+`, bad extension tail, or a
  19th digit (no valid reading holds more than 18: 011 + 3-digit code +
  trunk 0 + 11-digit national) settles the line INVALID immediately.
- Prefix order exactly as specified: `+`, else `00`, else `011`, else a
  leading `0` is INVALID, else ten digits starting 2-9 are North American
  (`+1` prepended), else digits are read as calling code + national part.
- The 46 calling codes live in `Int32Array` tables indexed by the 2- or
  3-digit code (code 1 special-cased); each value is
  `(lengthBitmask << 1) | trunkFlag`, so length validity (including
  Nigeria's 8-or-10 gap) is one bit test. One trunk `0` is dropped where
  the table says so; Italy (`+39`) keeps a leading `0`; `+1` national
  numbers must start 2-9; other national numbers must not start with `0`.
- Answers are written as bytes into one preallocated output buffer
  (8 bytes per input byte worst case: an empty line becomes `INVALID\n`)
  and written with a single `writeFileSync`.

## Iteration

- v1: straightforward byte scan with a digit-count guard and a recomputed
  numeric calling code for the Italy/+1 checks.
- v2 (current): removed the now-redundant scratch guard (the 18-digit cap
  bounds the index), replaced the recomputed code with direct digit tests
  for Italy and `cl === 1`, ordered the noise comparisons by expected
  frequency, and trimmed the header comment (Node strips types from
  main.ts at every start, so source size is on the timed path).
- A single-pass variant without the per-line `indexOf` was considered and
  dropped: native memchr plus a tight scan is at least as fast and the
  line-boundary logic stays simpler and fuzz-proven.

## Verification

- All 4 public examples byte-exact (`cmp`): ex1-brief (5 lines),
  ex2-rules (83), ex3-countries (276, CR LF), p1-practice (52,000).
- Independent Python reference implementation of the seven steps compared
  on 124,014 generated lines (structured per-code length sweeps around
  every bound, prefix/trunk/extension/noise combinations, bare-digit
  lengths 0-19, random character soup, mutations of valid numbers, hand
  edges, CR LF on every 7th line): 0 mismatches, 13,890 valid.
- stdin/stdout fallback checked by hand.

## Benchmark (local, throttled shared CPU, Node 24; grader is Node 22)

- Practice test (52,000 lines, 0.97 MB): ~0.60-0.70 s wall per process
  run including Node start; a do-nothing entry took ~0.42-0.50 s on the
  same machine at the same time, so the solve itself is roughly
  0.15-0.20 s locally. The kit reports the reference at 0.09-0.10 s CPU
  total per hidden test on the graders' image.
- Practice input repeated 10x (520,000 lines, 9.7 MB): min 495 ms,
  median 572 ms wall including start and writing 5.7 MB of output.
- Local timings are noisy (shared 1.5 CPU); treat them as order-of-
  magnitude only. The 1.9 s per-test cap has a wide margin either way.
