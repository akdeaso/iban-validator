# Fastest Bulk IBAN Checksum Validator in Node

![make.fun](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)
![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/akdeaso/iban-validator/rank.svg)
![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/akdeaso/iban-validator/reward.svg)

Entry for the [make.fun bounty](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9): validate bulk IBAN candidates via ISO 13616 mod-97 in pure Node, least CPU time wins.

`main.ts` is a one-line CommonJS trampoline into `a.cjs` (zero dependencies, Node standard library only). The validator makes one pass over the input bytes: body characters are consumed four at a time (or space + four, the grouped layout) through a 2-byte table packing each pair's multiplier and value modulo 97, using 100 = 3 (mod 97) for a letter so the running remainder stays small and is reduced only rarely. Lines whose answer is already decided are skipped by a tight scan to the newline, and answers are written as 12-byte lines with three 32-bit stores each.
