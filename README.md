# SoulStrife

A lightweight browser aim trainer for VALORANT players. Practice clicking, tracking and reaction time on a dark grid. Create your own drills or pick from 26 built-in tasks.

## Start training

Open `index.html` in a desktop browser with mouse capture support. Keep the project files together. No build step, server or account is required.

1. Open Settings and enter your hipfire sensitivity and mouse DPI.
2. Pick a task. Press Space to start and Esc to exit.
3. Use History to compare runs. Personal bests are grouped by task and duration.

Press **/** to search. Star a task to save it to Favorites. Select **New task** to customize the exercise, duration, target radius and target count or speed.

## Manage tasks

Select a task and click the trash icon beside its title. Confirming permanently deletes a custom task. Built-in tasks can be removed and restored with the sliders icon beside **Task library**. Both actions preserve completed scores in History.

## Sensitivity finder

The finder uses first-flick distance and tracking speed to suggest a trial sensitivity after seven qualifying minutes. Each run needs at least eight usable measurements. Each skill needs three qualifying runs to influence a suggestion. Trials are optional and capped at a 5% change. Applying one affects SoulStrife only.

The [model notes](sensitivity-study/ANALYSIS.md) explain the assumptions. The [standalone simulator](sensitivity-study/index.html) is separate from live practice. Reaction tests do not contribute to recommendations.

## Local storage

Tasks, settings, audio clips, sensitivity summaries and the latest 500 results stay in the current browser. Keep using the same browser profile and page location to retain your data. Clearing site data can remove it.

## Tests

With Node.js installed, run the following from the repository root.

```sh
node --test aim-finder.test.js sensitivity-study/model.test.js
```

SoulStrife is an independent practice tool. Benchmark drills are inspired by the [Voltaic VALORANT guide](https://voltaic.gg/resources/valorant-benchmarks-guide) and do not produce official rankings. Browser input and display latency can affect measurements.
