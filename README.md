# SoulStrife

A lightweight browser aim trainer for VALORANT players. Practice clicking, tracking and reaction time on a dark grid. Create your own drills or pick from 26 built-in tasks.

## Start training

Open `index.html` in a desktop browser with mouse capture support. Keep the project files together. No build step, server or account is required.

1. Open Settings and enter your hipfire sensitivity and mouse DPI.
2. Pick a task and press Space to enter the range. Aim freely, then left-click to start the timer. The first click counts as a shot in clicking drills and starts movement in tracking drills. Press Esc to pause.
3. Open **Analytics** to compare runs or choose a result in **History**. Personal bests are grouped by task and duration.

Press **/** to search. Star a task to save it to Favorites. Select **New task** to customize the exercise, duration, target radius and target count or speed.

## Range resolution

Open **Settings → Range resolution** before training or from the pause menu. **Auto** follows the window size and display scaling. Choose a preset or enter a **Custom** width and height to keep the same render resolution across window sizes. The setting applies to clicking and tracking drills and the expanded preview. It leaves your desktop resolution unchanged.

The range keeps its aspect ratio, adding black bars when needed. Match the aspect ratio you use in VALORANT for a similar view. Each mouse count turns the camera by 0.07° × sensitivity, with a 103° horizontal field of view. Changing the displayed width can still affect how far a target appears to move on your screen. The active resolution and mouse input mode appear in the lower right during practice.

## Pause a task

Press **Esc** during a task to freeze the timer and open **Settings**, **Crosshair** or **Analytics**. Close each panel to return to the pause menu. **Resume task** continues from the same score and target positions. **Exit task** discards the unfinished run. Losing mouse capture or switching windows also pauses training.

Changing sensitivity or DPI takes effect on resume. Runs that use multiple input settings are labeled **Mixed settings** and excluded from sensitivity comparisons and recommendations. Reaction tests retain completed trials and restart an interrupted cue with a fresh delay.

## Manage tasks

Select a task and click the trash icon beside its title. Confirming permanently deletes a custom task. Built-in tasks can be removed and restored with the sliders icon beside **Task library**. Both actions preserve completed scores in History.

## Sensitivity finder

The finder uses first-flick distance and tracking speed to suggest a trial sensitivity after seven qualifying minutes. Each run needs at least eight usable measurements. Each skill needs three qualifying runs to influence a suggestion. Trials are optional and capped at a 5% change. Applying one affects SoulStrife only.

The [model notes](sensitivity-study/ANALYSIS.md) explain the assumptions. The [standalone simulator](sensitivity-study/index.html) is separate from live practice. Reaction tests do not contribute to recommendations.

## Analytics

Finish a run and open the review on the results screen. **Analyze** opens the current task, while **Analytics** lets you switch tasks, durations and setups. Select 7, 30 or 90 days, or all history.

- **Overview** shows a run summary, a practice suggestion and shortcuts to available drills. These shortcuts use your current settings.
- **Shot map** shows the latest 50 mapped clicks and compares them with the preceding 50. Filter by distance and direction. The dashed ring represents the target edge. The table compares distances at the selected direction.
- **Recovery** shows visible time on target and time to regain contact after horizontal reversals. **Trials** shows the five valid responses in a reaction test.
- **Progress** charts scores, consistency and speed versus accuracy where available. A session check compares the first and last three results after six comparable runs with breaks of up to ten minutes. A decline is a prompt to retest after resting. Changes in pace or attention can also explain it.
- **Sensitivity** compares median results at different sensitivities for the same task, duration, DPI and input mode. Selecting a row leaves your settings unchanged.

Start with **Headshot Flick** for first-shot accuracy. The timer runs from the target's first displayed frame to your first click, including aiming time. The opening shot counts toward accuracy but has no timing sample. Retries and untouched targets are separate. First-stop corrections are estimates from measurable flicks. Directness compares the angular distance between the start and end of the movement with total mouse travel.

Grid Shot and other group drills report click accuracy and hits per minute. Ambiguous misses count toward accuracy and stay off the map. Older runs retain their original scores and measurements. Choose **All history** if a legacy date cannot be read by the browser.

## Local storage

Tasks, settings, audio clips, sensitivity summaries and the latest 500 results stay in the current browser. Keep using the same browser profile and page location to retain your data. Clearing site data can remove it.

The shot map stores up to 100 endpoints per distance band per run in IndexedDB. No cursor paths are saved. If IndexedDB is unavailable, up to 25 recent maps remain in memory until the tab closes or reloads.

## Tests

With Node.js installed, run the following from the repository root.

```sh
node --test range.test.js aim-finder.test.js sensitivity-study/model.test.js analytics/metrics.test.js
```

SoulStrife is an independent practice tool. Benchmark drills are inspired by the [Voltaic VALORANT guide](https://voltaic.gg/resources/valorant-benchmarks-guide) and do not produce official rankings. Browser input and display latency can affect measurements.
