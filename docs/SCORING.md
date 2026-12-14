# How a verdict closes a case

A case closes when the cause matches the answer key and the total reaches **60/100**. The hypothesis is worth 50 points. Another 50 depend on which observations the investigator chose. The weights are rules for a synthetic puzzle, without empirical calibration.

## Which pins count?

The [scorer](../src/domain/scoring.ts) deduplicates submitted IDs and looks them up against the current case. Unknown IDs have no effect. Every primary clue is equally valid. The panel, pin order and time spent investigating do not affect the result.

| Symbol | Count |
| --- | --- |
| P, D | Primary clues and distractors available in the file |
| H | Pinned primary clues |
| R, B | Pinned red herrings and routine observations |
| N | Unrelated pins, equal to R + B |

## Selection test

The selection needs at least one hit, a strict majority of primary pins and a higher primary share than the file as a whole. For a file with distractors, the two comparisons are

$$
H > N \qquad \frac{H}{H+N} > \frac{P}{P+D}
$$

The second comparison simplifies to **H × D > N × P**. Integer multiplication avoids rounding at the boundary. Pinning the entire file makes both products equal, even if most clues are primary. Submitting every distractor while omitting a primary also fails. If the file has no distractors, only the majority rule applies. A file without primary evidence cannot close.

The majority rule prevents a large pile of irrelevant pins from passing in a decoy-heavy case. The file comparison protects easy cases where three of four clues may already be primary. The test judges selection quality. It cannot tell whether a player guessed a good subset.

## Points

- **Cause** earns 50 for a match and zero otherwise.
- **Coverage** rewards finding different parts of the explanation. Round the share of primary observations to points once, using JavaScript’s `Math.round`.
- **Relevance** starts at 15 with at least one hit. A misleading lead costs 7 and a routine observation costs 4. A deliberate decoy carries a larger penalty because it supports a competing account.

For a qualifying selection, add coverage C and relevance L to get the evidence subtotal E.

$$
\begin{aligned}
C &= \operatorname{round}(35H/P) \\
L &= \max(0,15-7R-4B) \\
E &= C + L
\end{aligned}
$$

Otherwise **E = 0**. The scorer retains raw coverage and relevance for diagnostics. The debrief shows the credited amounts and explains why a selection failed. The final score is cause points plus E. A wrong cause can earn at most 50.

| Rank | S | A | B | C | F |
| --- | --- | --- | --- | --- | --- |
| Score | 90–100 | 75–89 | 60–74 | 40–59 | 0–39 |

## Worked case · Ghost Drift

The [fixture](../src/data/handcraftedCases.ts) contains three primary observations and two red herrings. The first five examples assume the correct cause.

| Pins | Selection | Cause | Coverage | Relevance | Total |
| --- | --- | ---: | ---: | ---: | ---: |
| None | No support | 50 | 0 | 0 | 50 |
| One primary | Accepted | 50 | 12 | 15 | **77** |
| Two primary, one red herring | Accepted, 2 × 2 > 1 × 3 | 50 | 23 | 8 | **81** |
| All five | Equal to the file | 50 | 0 | 0 | 50 |
| All three primary only | Accepted | 50 | 35 | 15 | **100** |
| All three primary, wrong cause | Accepted evidence | 0 | 35 | 15 | 50 |

Previously, selecting all five earned 50 + 35 + 1 = 86. The selection test removes that shortcut without prescribing a single correct subset. Existing browser records retain historical best scores because they do not store the original submissions.

[Scoring tests](../src/domain/__tests__/scoring.test.ts) · [Generated cases](../src/domain/__tests__/caseGenerator.test.ts) · [Return to the investigation](../README.md)
