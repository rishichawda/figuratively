# Contributing

## Branches

`main` is the released version. The site is built from it, and the skill is installed from it. Please open pull requests against `dev`. For a release, the version is tagged on `dev`, and `main` moves up to it once npm has it.

If a documentation fix also applies to the released version, it can go to `main` first and then be merged into `dev`.

## Before a change

- You need Node 22.18 or later. Install Google Chrome too, because the browser and video tests are skipped without it. The `ffmpeg` tests are skipped if you don't have `ffmpeg`.
- Run `npm install`, then `npm run check`. It runs the type check, the tests and the build, and all of them have to pass.

## In a change

- Add a test with every fix or feature. It should fail without your change.
- Put colours, sizes and spacing in `src/theme/tokens.json`, not in the code.
- Don't add a flag that turns off a lint finding.
- If your change makes figures look different, run `node scripts/gallery.ts` (about two minutes, needs Chrome) and look at the pictures. The tests fail while `gallery/` is out of date.
- After a change to `src/spec/types.ts`, run `npm run schema`.
- When you update `figuratively-icons`, use the same version in `package.json` and `site/package.json`. Then run `npm run outline` (needs Chrome), `npm run schema` and `node scripts/gallery.ts`.

## The built skill

Some files in `skills/figuratively` are built from the source: `scripts`, `assets`, `examples`, `schema`, `references/objects.txt` and the licence files. Please don't edit them or commit them with your change, because the `release` workflow builds and commits them.

Before you run that workflow, bump the version in `package.json` and in the plugin manifest, because installed plugins only update when the version changes. Run it before you announce the version. `npm run release:check` tells you if the committed files match the source.

## A release

1. Run the `release` workflow on `dev`. It builds and commits the files of the skill.
2. Write the release notes in a file, and push a signed tag that holds them. For version 1.2.3, run this on the commit you want to release:

   ```sh
   git tag -s v1.2.3 --cleanup=whitespace -m 1.2.3 -m "$(cat notes.md)"
   git push origin v1.2.3
   ```

   The tag starts the `publish` workflow, which stops if the tag isn't signed or has no notes.
3. Approve the `npm` environment in that run, and then the version on npm. An alpha such as `1.2.3-alpha.1` gets the npm tag `alpha` and not `latest`.
4. When npm has the version, move `main` to the tag. The site and the skill come from `main`, so they never describe a version that nobody can install.

When npm and `main` both have the version, the workflow makes the GitHub release with your notes. It waits for almost 6 hours. After that, run its last job again.

## Sign off

Contributions are accepted under the [Developer Certificate of Origin](https://developercertificate.org/). Sign each commit:

```sh
git commit -s
```
