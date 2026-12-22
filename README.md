# Fastest Phone Normalizer

[![make.fun](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/vedreal/phone-normalizer-dec22-01/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/leaderboard)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/vedreal/phone-normalizer-dec22-01/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)

A Node 22 program that normalizes messy international phone numbers to
E.164 form, one per line, writing `INVALID` for any line the rules cannot
normalize. It reads the only file in `/input` and writes the matching file
in `/output` (locally it also accepts input/output file arguments, or
stdin/stdout when `/input` is absent).

The seven reading steps are implemented exactly: extension tails
(`x`, `ext`, `ext.`, `extension`, `#`, 1-6 digits) are recognised and
dropped; spaces, tabs, hyphens, dots, slashes and brackets are noise; a
leading `+`, `00` or `011` is the international prefix (only one), a bare
trunk `0` is invalid, and ten bare digits starting 2-9 are a North
American number. The 46 calling codes of the table carry their trunk-0
flag and allowed national-number lengths (Nigeria's 8-or-10 included);
Italy keeps a leading `0`, and a `+1` national number must start 2-9.

Speed: one pass over the input bytes with no regex and no per-line
strings or arrays. Digits collect into a reused scratch buffer, calling
codes resolve through typed-array tables packing length bitmasks, lines
are abandoned as soon as a step settles them `INVALID`, and answers are
written into a single preallocated output buffer.

Verified byte-exact against all four public examples (including the
52,000-line practice test) and against an independent reference
implementation on 124,014 fuzz lines with zero mismatches. See NOTES.md.
