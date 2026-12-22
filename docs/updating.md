# Updating

A newer release of the starter is merged into your copy with git, so your changes and the starter's are compared line by line. A branch named `starter` holds each release exactly as it arrived, which is how git tells your changes apart from the starter's.

`version` in `package.json` and the top entry in `CHANGELOG.md` name the release you are on. Leave both to the starter, and do not use them to number your own product.

## Before your first change

Commit the files as you received them, then mark that commit:

```sh
git branch starter
git push origin starter
```

In a folder that is not a repository yet, run `git init`, `git add --all` and `git commit -m "starter"` first. Skip the push if you have no remote.

Never commit your own work to `starter`. After a fresh clone, bring it back with `git branch starter origin/starter`.

## Take a release

You need the files of the newer release in a folder outside your project, such as an unzipped download or a fresh clone. Below, `<release>` is the full path to that folder and `<version>` is its version. Run the commands from your project root, on your main branch, with nothing uncommitted.

Stop if a command fails. The one exception is `git merge` in step 3, which reports failure when there are conflicts to settle.

### 1. Read what changed

In the release, read every `CHANGELOG.md` entry newer than your version.

### 2. Record the release on `starter`

This works in a temporary second checkout, so your files are not touched.

```sh
git worktree add ../starter-update starter
git -C ../starter-update rm -r -q --cached .
git -C ../starter-update --work-tree="<release>" add --all
git -C ../starter-update diff --cached --stat
```

The last command lists what the release changed. If it lists nearly every file as deleted, the path is wrong: run `git worktree remove --force ../starter-update` and start this step again. Otherwise:

```sh
git -C ../starter-update commit -m "starter <version>"
git worktree remove --force ../starter-update
```

### 3. Merge it on a new branch

```sh
git switch -c update-<version>
git merge --no-ff --no-commit starter
git status
```

Nothing is committed yet. `git merge --abort` puts everything back.

### 4. Settle each file by its owner

Look up every changed or conflicted file in [Who owns what](#who-owns-what).

| Owner | What to do |
| --- | --- |
| Yours | Keep your version: `git restore --source=HEAD --staged --worktree -- <path>`. To take part of the starter's change instead, edit the file and run `git add <path>`. |
| Starter | Take the release's version: `git restore --source=starter --staged --worktree -- <path>`. |
| Shared | Keep your values and the starter's new structure. Resolve any conflict markers, then `git add <path>`. |

Two cases need another command:

- You deleted a file and the release changed it. `git rm <path>` keeps it deleted.
- The release added a file you do not want, such as a new example. `git rm -f <path>` leaves it out.

A change you decline is not offered again.

`package.json` is shared: keep your `name`, scripts and packages, and take the starter's `version` and package versions. For `package-lock.json`, take the starter's file and let npm add your packages back. Resolve `package.json` first, then:

```sh
git restore --source=starter --staged --worktree -- package-lock.json
npm install
git add package.json package-lock.json
```

Before you go on, `git status` must list no unmerged paths.

### 5. Check, then commit

```sh
npm run check
npm run check:browser
git add --all
git commit -m "Update starter to <version>"
```

Look at your pages in light and dark. Then merge `update-<version>` into your main branch with a merge commit. A squash or a rebase drops the link to `starter`, and the next update would raise the same conflicts again.

Push both branches.

## Who owns what

The most specific path wins: `src/components/shell/brand.tsx` is yours although the rest of its folder is shared. A file you add that is not listed is yours.

| Path | Owner | Notes |
| --- | --- | --- |
| `README.md` | Yours | Your project's title and notes |
| `public/` | Yours | Your static files |
| `src/app/` | Yours | Your pages and the tab icon |
| `src/lib/site.ts` | Yours | Product name and description |
| `src/components/shell/brand.tsx` | Yours | Mark and wordmark |
| `src/components/library/` | Yours | Your components |
| `.gitignore` | Shared | |
| `AGENTS.md` | Shared | Keep your own rules |
| `netlify.toml` | Shared | |
| `next.config.ts` | Shared | |
| `package.json` | Shared | |
| `scripts/registry.mjs` | Shared | Your registry name and homepage |
| `src/app/layout.tsx` | Shared | Typeface and page shell |
| `src/app/globals.css` | Shared | |
| `src/components/shell/` | Shared | Header, footer and menu |
| `src/components/library/index.ts` | Shared | Your list of components |
| `src/lib/routes.ts` | Shared | Your links |
| `src/styles/tokens.css` | Shared | Your colors and sizes |
| `.npmrc` | Starter | |
| `.nvmrc` | Starter | |
| `CHANGELOG.md` | Starter | |
| `docs/` | Starter | |
| `eslint.config.mjs` | Starter | |
| `package-lock.json` | Starter | Then run `npm install` |
| `postcss.config.mjs` | Starter | |
| `scripts/` | Starter | |
| `tsconfig.json` | Starter | |
| `src/app/components/` | Starter | The component demo pages |
| `src/components/library/fixture-note/` | Starter | The example: if you deleted it, keep it deleted |
| `.browser-check/` | Generated | Not in git |
| `.netlify/` | Generated | Not in git |
| `.next/` | Generated | Not in git |
| `next-env.d.ts` | Generated | Not in git |
| `node_modules/` | Generated | Not in git |
| `public/r/` | Generated | Not in git |
| `tsconfig.tsbuildinfo` | Generated | Not in git |

## If you have no `starter` branch

Find a commit that holds the files exactly as you received them, and run `git branch starter <commit>`. `git rev-list --max-parents=0 HEAD` prints your first commit, which is that commit only if you committed before editing.

With no such commit there is no safe merge. Compare the two releases with `git diff --no-index <old-release> <release>` and apply the changes by hand.

## Exact versions

Every package in `package.json` and in a component's `registry-item.json` is pinned to an exact version. Two things are not pinned: the Netlify plugin in `netlify.toml`, which [Netlify recommends leaving unpinned](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/), and Node.js, which `.nvmrc` sets by major version.

`npm run check` fails if a package in `package.json` has a range, if `package.json`, `package-lock.json` and `CHANGELOG.md` name different versions, or, while the package is still named `velox-next-starter`, if a file in git has no owner in the table above.
