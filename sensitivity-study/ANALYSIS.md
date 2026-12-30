# Sensitivity Finder 2.0 · behavioral analysis

## What the evidence supports

I identified the requested feature as the premium Sensitivity Finder 2.0 in Aimlabs+. Aimlabs describes its background estimator under the Mouselabs name. I found no installed copy, premium session capture, paired input/output measurements or source code to inspect. This is a reconstruction of the published behavior and a testable independent hypothesis. It does not establish the implementation or reproduce subscriber output.

| Evidence | What it establishes | What remains unknown |
|---|---|---|
| [Aimlabs+ feature list](https://aimlabs.com/aimlabs) | The subscription includes Sensitivity Finder 2.0. Advanced results and coaching are listed separately. | Which of those extra metrics the finder consumes. |
| [Aimlabs' Mouselabs explanation](https://aimlabs.com/articles/aimlabs/aimlabs-mouselabs-explained-smarter-sensitivity-finder-better-results/) | It observes ordinary practice, considers undershooting, overshooting and tracking speed, and periodically recomputes a suggestion. The article specifies seven minutes of task time and a history of up to 100 sessions. The user can apply or revert a suggestion. | Definitions of a session and eligible time, how interrupted runs count, whether the update is visible mid-run, model type, features, weighting and thresholds. |
| [July 2025 update notes mirrored by SteamDB](https://steamdb.info/patchnotes/19346026/) | The announcement describes background operation across tasks, learning from strong performances and errors, and an overall suggestion. | How it identifies strong performances, how it combines tasks or handles different input profiles. |

The earlier Universal Sensitivity Finder actively tried multiple settings. The newer description allows a passive method. A passive estimator can observe a systematic aiming bias at one setting. It cannot establish from that bias alone which untried sensitivity would maximize the player's performance.

## What the data must distinguish

Two players can hit 80 of 100 shots and finish with the same score. One may repeatedly stop a little short and make a second movement to recover. The other may overshoot, reverse and land the same hits. Final score and accuracy cannot distinguish them. A click coordinate alone may also hide the first error.

Before integration, the trainer recorded scores and accuracy without any motion evidence. SoulStrife now saves the sensitivity and DPI with each new score. Its [live sampler](../aim-finder.js) reduces angular movements to separate summaries for sensitivity analysis. It does not backfill missing evidence from old scores.

A useful measurement would identify the intended target, mark movement onset and the end of the first fast movement, and compare the displacement with the target's required angle. Multi-target selection is ambiguous, so single-target stationary clicks are the easiest initial test. For tracking, use matched intervals of target and crosshair movement, exclude reversals and invisible targets, and keep reaction delay separate. A crosshair can trail a target at exactly the correct speed.

## Independent prototype

[Open the offline simulator](index.html). The presets generate synthetic runs. All simulator settings and measurements live in memory. The simulator neither reads SoulStrife storage nor writes to an Aimlabs account. Selecting a preset replaces imported measurements.

Only the broad measurement families, seven-minute cadence and 100-session horizon come from the published description. Every rule below is a design choice. The prototype interprets a session as one completed run. It does not attempt to identify or weight personal-best performances.

1. Use matching sensitivity and DPI. For a flick, let **d** be the angular displacement to the chosen target and **m** the actual turn to the first stopping point. For tracking, use the target and crosshair displacements over the same time interval. Both vectors use yaw and pitch in degrees.
2. Compute gain as **(m · d) / (d · d)**. Moving 10.8° along a required 10° movement gives 1.08. A sideways miss should not be mistaken for excess sensitivity.
3. Reject flagged ambiguous, clipped, hidden or direction-changing observations. Admit flicks of 50–500 ms covering at least 3° and tracking segments of 150–400 ms covering at least 1°. Reject gain outside 0.5–1.5 and lateral error greater than 20% of intended distance. These filters can bias the estimate if many errors are discarded.
4. Use the median gain for each skill with at least eight accepted events in a run. Count the full duration of a run with at least one such skill. When cumulative qualifying time crosses a multiple of 420 seconds, take the newest 100 eligible runs at that run's end. Between updates the previous snapshot stays fixed. One run crossing multiple boundaries produces one snapshot.
5. For each skill with at least three qualifying runs, take the median of its run medians. A gain within 2.5% of 1 is neutral. Require at least 70% of run medians to support a nonneutral direction. If the center is neutral but the median absolute deviation from 1 exceeds 5%, flag inconsistency. Hold when eligible skills disagree, including a neutral result paired with an error.
6. Let **G** be the geometric mean of supported skill gains. Try **current sensitivity / √G**. This moves halfway toward the inverse gain in logarithmic space. Limit the change to 5%, respecting 0.001 sensitivity steps. The app only presents a trial value.

For example, with both skill gains at 1.08 and a starting value of 0.350, the prototype suggests 0.337. With one gain at 1.08 and the other at 0.92, it holds 0.350. These examples describe the prototype, not measured Aimlabs results or a recommendation for any individual.

## Replaying measurements

Use **Replay local measurements** with a JSON array ordered oldest first, up to 5 MB. Set the simulation sensitivity and DPI to match. An event represents an already segmented movement. The prototype does not infer the intended target or segment raw mouse traces. The short schema example below intentionally contains too little evidence to trigger a change.

```json
[
  {
    "seconds": 60, "sens": 0.35, "dpi": 800,
    "events": [
      {"kind":"flick","ms":170,"expected":[10,0],"observed":[10.8,0.2]},
      {"kind":"track","ms":250,"expected":[-4,0],"observed":[-4.3,0]},
      {"kind":"track","ms":250,"expected":[3,1],"observed":[1,1],"reversal":true}
    ]
  }
]
```

Optional exclusion flags are `hidden`, `clipped`, `ambiguous` and `reversal`. The built-in examples alternate clicking and tracking runs. Variation is in percentage points, so the individual run medians can differ from the slider values. The plot uses the last evaluated snapshot once one exists. DPI partitions the data and does not multiply gain a second time.

Run `node --test sensitivity-study/model.test.js` from the project root. Ten tests exercise directional geometry, filtering, cadence, correction limits, conflicting signals, sparse samples, profile separation, snapshot stability, the history cap and outlier resistance. Passing these tests establishes internal behavior only.

## How to test the hypothesis against observable behavior

For an authorized session, keep the game profile, DPI, sensitivity, input method and task difficulty fixed. Record the baseline recommendation, version, active time, per-run scores and displayed suggestion after every run. Prior account history can affect every comparison. Avoid treating consecutive updates as independent observations.

| Question | Controlled contrast | What would challenge this prototype |
|---|---|---|
| What triggers an update? | Inspect before and after minute seven, including one run spanning the boundary. Repeat with idle menu time. | A visible mid-run refresh or idle time advancing the update. An unchanged rounded number alone proves nothing. |
| Which flick endpoint matters? | Compare direct hits with overshoot-and-correct hits at similar shot accuracy and pace. Measure initial and final movement separately. | Suggestions following only the final click error across matched sessions. |
| Is tracking error about speed or position? | Compare steady trailing at the right speed with genuine speed mismatch on long straight segments. | A reliable change from constant position lag alone. |
| Do high scores carry more weight? | Contrast a few high-scoring runs against more ordinary runs with the opposite signed error. Reverse the order on a repeat. | The best runs dominate independently of order, challenging equal run weights. |
| Does a proposed change help? | Alternate equal blocks at the baseline and candidate in ABBA and BAAB order with the same warm-up. Compare first-shot accuracy, time to hit and visible time on target separately. | A change that helps only through slower shooting or makes tracking worse should not be called an overall improvement. |

A recorded before-and-after recommendation plus corresponding movement traces would let us evaluate direction agreement and absolute prediction error on unseen sessions. Without paired observations, no numerical fidelity claim is justified.
