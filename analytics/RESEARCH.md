# SoulStrife analytics recommendation

This is the original design proposal. The [implemented dashboard](../README.md#analytics) keeps dots in screen orientation and uses signed error along the movement to classify overshoots. It computes distance comparisons from locally retained endpoints. Group drills map hits and clearly attributable misses separately from overall accuracy.

## First-shot review

After a Headshot Flick run, answer two questions. **Am I getting faster at the same accuracy? Which shots should I practice next?**

SoulStrife awards 100 points per hit. In a minute, 70 hits from 75 shots and 70 hits from 100 shots both score 7,000. Current accuracy distinguishes those runs, but neither score nor overall accuracy tells us whether the first click on each new target connected. [Scoring and saved results](../trainer.js#L276-L337)

### Example result with invented data

> **Wide flicks got faster, but more first shots missed.** Median time to first click fell from 352 to 318 ms on flicks of 15° or more. First-shot accuracy fell from 86% to 72%. Eleven of the 14 misses went beyond the target.
>
> **Next drill** · Repeat Headshot Flick for 60 seconds. Focus on stopping before you click. Check whether wide-flick accuracy recovers at a similar pace.

Plot one dot per first click relative to the target center. Mirror leftward flicks horizontally so the right side always means past the target. Count an overshoot only when the forward error exceeds one target radius. Preserve the original direction for left-versus-right comparisons. Give the player one button to repeat the drill. Keep sensitivity adjustments in the existing finder.

## Research basis

- [An Aim Lab study of professional-level players](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2022.979293/full) examined shot time and distance from target center across two target sizes. Movement depended on task demands. Compare equivalent drills and display both speed and precision. First-shot hit rate is a simpler product metric than the continuous spatial error measured in that study.
- [Aimlabs+ Results+](https://aimlabs.com/aimlabs) lists pace, shot timing, flick direction and movement efficiency. These are useful comparison features. The product listing does not validate a particular coaching rule.
- [Voltaic's fundamental routines](https://voltaic.gg/resources/fundamental-routine) recommend balancing speed and accuracy and adapting practice to weaknesses. A repeated comparison in one drill can guide practice. It cannot establish improvement in VALORANT matches.

## Measurement plan

1. **Start with Headshot Flick.** Its one visible target makes intent clear. Record the first displayed frame for each target and the initial crosshair-to-target angular offset. Use the first primary press, hit or miss, as the end of the interval. Mark subsequent clicks on the same target as retries. Include first-click misses even when the player never corrects them. Count untouched targets separately. [Target creation](../trainer.js#L260-L275) and [mouse handling](../trainer.js#L364-L388)
2. **Measure time and precision together.** Report the median interval across all first clicks, first hits divided by attempted targets, and median distance from the target center in target radii. Label the interval “time to first click.” It includes aiming and decision time. [Reaction Time](../reaction.js#L84-L95) measures a separate response.
3. **Compare like with like.** Match task version, duration, sensitivity, DPI and input mode. Group starting angles into short (3° to under 7°), medium (7° to under 15°) and wide (15° or more). Include smaller movements in overall accuracy only. Compare the latest 50 first attempts with the preceding 50 in each band. Show counts while collecting data. Withhold directional coaching until there are at least 20 first clicks per side in the same band and the pattern recurs in a second run. These are proposed launch defaults to test. When speed and accuracy change in opposite directions, report the trade-off.
4. **Keep summaries local.** Add a versioned summary to each new history record with an epoch timestamp, input mode, counts and per-band medians. Keep a bounded buffer of 100 first-click endpoints and times per distance band for the current setup. Discard mouse paths. Existing history supports score and rounded accuracy trends only. The [sensitivity sampler](../aim-finder.js#L103-L161) filters ambiguous movements and groups accepted runs by settings. That subset would exclude some misses, so use all first attempts for the accuracy denominator.
5. **Expand after validation.** For tracking, pair visible time on target with time to regain contact after a reversal. Track reversals independently because the [current sampler](../aim-finder.js#L93-L100) resets those intervals. For Grid Shot, report hits per minute and click accuracy until target intent can be established.

**Acceptance check.** Replaying a miss followed by a hit on the same target must produce one attempted target, zero first-shot hits, one retry and one eventual hit. Verify identical movement traces yield the same breakdown across frame rates within one displayed frame of timing variation. Do not infer unsaved metrics for old runs.
