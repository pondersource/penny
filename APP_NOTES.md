# Notes on Penny

What is specific to this app. The rules that all our forks share are in
[AGENTS.md](AGENTS.md).

- **Upstream:** [vincenttunru/penny](https://gitlab.com/vincenttunru/penny), on
  GitLab. GitHub does not know that this is a fork, so it has no button to
  update it; see below.
- **Live site:** <https://penny.pondersource.com>, published on every push to
  `main` (`.github/workflows/pages.yml`)

## Follow upstream

```sh
git remote add upstream https://gitlab.com/vincenttunru/penny.git
git fetch upstream
git log main..upstream/main    # what is new there
git merge upstream/main        # on a branch, for a pull request
```

## Only for Solid

Penny has no Atomic version and no other storages, on purpose. It shows the
statements, the access rules and the linked resources of a Solid Pod, and the
other storages have none of those.

- To look at the data in an Atomic drive, use Atomic itself, or
  [Inspektor](https://github.com/pondersource/inspektor) for the JSON.
- To look at the files in a remoteStorage account, use Inspektor.

## Checks

Use Node.js 20 and `npm ci`.

- `npm test`
- `npm run build:standalone`, then `npm run e2e:standalone`.
  `standalone-pod.spec.ts` answers for the Pod itself. `standalone.spec.ts`
  reads a Pod on solidcommunity.net, so it is not part of the GitHub workflow.
- `npm run build:server-ui`, then `npm run e2e:server-ui`. This one starts a
  Solid server.

Penny does not use rs.js, so it has no stand-in for it like our other forks.
