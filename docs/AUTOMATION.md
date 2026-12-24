# Automation

Macanux grows a little every day. This page explains how that works, what it is allowed to do, and
how to stop it.

## The idea

Tasks are described first, finished second, and published third. The three steps do not have to
happen on the same day, or by the same hands.

```mermaid
flowchart LR
  backlog[roadmap/backlog<br/>what to do] --> next[branch next<br/>finished, one commit per task]
  next --> train{Daily train}
  train -- passes --> main[branch main]
  train -- fails 3 times --> parked[branch parked/MX-...]
  main --> pages[GitHub Pages and<br/>macanux.web.app]
```

- **The backlog** holds tasks that are small enough for one commit, each with acceptance criteria
  and the tests it needs.
- **The branch `next`** is a queue of finished work, prepared by hand or with automated tools. Every
  commit there belongs to exactly one task.
- **The train** is the workflow [`daily.yml`](../.github/workflows/daily.yml). Every morning it takes
  a few tasks from `next`, checks each of them on top of `main`, and adds them.

Commits that arrived this way end with a line like `Task: MX-0101`. The date of such a commit is the
moment it landed. Nothing is backdated, and nothing is committed only to have a commit.

## A day

At 06:23 UTC the train starts. A second run at 16:41 UTC only fills up what is missing, because
GitHub may delay or drop scheduled runs. The goal is 5 tasks a day, and 7 are the limit, however
often it runs.

For every task, most important first and never before the tasks it depends on:

1. The commit may only touch `src/`, `tests/`, `docs/` and `public/`.
2. It is put on top of `main`. A conflict or an empty change ends the attempt.
3. The train itself writes the changelog, the progress and the generated documentation.
4. Types, lint, format, tests, documentation, backlog and build have to pass.
5. All of it becomes one commit.

At the end the browser tests run for all of them together. When they fail, the train takes off one
task after another until they pass. Then everything is pushed at once, and published. When
`next` has changed in the meantime, only `main` moves, and the next run puts `next` in order.

When nothing is ready, nothing is committed. The summary of the run says why.

### When something fails

A task that does not pass stays on `next` with a note about the reason, and gets another try the
next day. After three failures it moves to a branch of its own, `parked/MX-...`, and an issue asks
for help. The same happens when there are finished tasks for less than three days left.

Before a task gets the blame, the train checks `main` without it. If that already fails, the run
stops and no task is marked.

## Limits

- The job that runs the code of a task can only read the repository. It hands over a bundle of
  commits. The job that can write never runs that code. It looks at every commit again: author,
  message, task, places, number.
- A task cannot change workflows, scripts, dependencies, the train or its rules. Such changes need a
  pull request.
- Every job gets only the permissions it needs. Actions are pinned to exact commits.
- There is never more than one train at a time, and it never overwrites work that somebody pushed in
  the meantime.
- It needs no secrets except the one for Firebase Hosting, and that one is optional.

## Controls

| To do this                   | Do that                                                                                                    |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Pause it                     | Set the repository variable `TRAIN_STATUS` to `paused`. Runs by hand still work                            |
| Stop everything              | Set `TRAIN_STATUS` to `stopped`, and cancel a run that is already going                                    |
| Go on                        | Delete the variable                                                                                        |
| Run it now                   | _Actions, Daily, Run workflow_. A number there means that many tasks, within the limit of the day          |
| Change the number of tasks   | `dailyTarget` and `dailyMax` in [`automation/config.json`](../automation/config.json), with a pull request |
| Leave a task out             | `npm run train -- skip MX-0101 "reason"`                                                                   |
| Give a parked task a new try | `npm run train -- retry MX-0101`                                                                           |

Variables are under _Settings, Secrets and variables, Actions, Variables_, or from the command line:

```sh
gh variable set TRAIN_STATUS --body paused
gh variable delete TRAIN_STATUS
gh workflow run daily.yml -f count=2
```

## Tasks

Tasks live in `roadmap/backlog/<version>.json`:

| Field          | Meaning                                                    |
| -------------- | ---------------------------------------------------------- |
| `id`           | `MX-0001`, never used twice                                |
| `title`        | A sentence for users. It becomes the line in the changelog |
| `description`  | What it does and why, precise enough to start              |
| `category`     | Which part of the system                                   |
| `priority`     | 1 comes first, 5 can wait                                  |
| `dependencies` | Tasks that have to land before                             |
| `complexity`   | `small`, `medium` or `large`                               |
| `acceptance`   | What has to be true when it is done                        |
| `tests`        | What the tests have to prove                               |
| `version`      | The milestone                                              |

The status is not written down but found out, so it cannot be wrong:

| Status        | Where the task is                                             |
| ------------- | ------------------------------------------------------------- |
| `ready`       | Nobody has done it yet, and nothing is in the way             |
| `pending`     | Waits for other tasks                                         |
| `in_progress` | Finished and on `next`, waits for its day                     |
| `completed`   | On `main`. `roadmap/progress.json` knows the day              |
| `failed`      | On a `parked/` branch                                         |
| `blocked`     | Depends on a task that failed or was left out                 |
| `skipped`     | Left out on purpose. The reason is in `roadmap/progress.json` |

```sh
npm run train -- status        # everything at a glance
npm run train -- next 5        # the next tasks, with all their details
npm run train -- show MX-0101
npm run train -- list ready
npm run train -- add --help
npm run train -- validate      # cycles, duplicates, missing fields
```

## Finishing a task

```sh
git switch next && git pull --rebase
npm run train -- next 1        # what is it about?
# ... write it, with its tests ...
npm run check
git commit                     # one commit, and "Task: MX-0101" as its last line
git push
```

Leave out the changelog, the progress and `docs/commands.md`. The train writes them, and refuses
tasks that do it themselves. `npm run train -- land` tries the whole run on your own machine without
pushing anything.

## The other workflows

| Workflow      | When                             | What                                                                   |
| ------------- | -------------------------------- | ---------------------------------------------------------------------- |
| `ci.yml`      | Every push to `main`, every PR   | All checks. On `main` it publishes afterwards                          |
| `deploy.yml`  | Called by the others, or by hand | Builds once, publishes on GitHub Pages and Firebase Hosting            |
| `deps.yml`    | Mondays                          | Looks for known vulnerabilities and opens an issue. It changes nothing |
| `release.yml` | A new release                    | Checks the tag and attaches the built site                             |
| `checks.yml`  | Called by the others             | The list of checks, in one place                                       |

## Costs

None. GitHub Actions and Pages are free for public repositories, and Firebase Hosting is free up to
10 GB of traffic a month. GitHub switches off schedules in repositories without any activity for 60
days, which does not happen while the train is running.
