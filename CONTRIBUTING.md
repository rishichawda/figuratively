# Contributing

## Branches

`main` is the released version. The site is built from it, and the skill is installed from it. Please open pull requests against `dev`. For a release, `main` is moved up to `dev` and then tagged.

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

Run the `release` workflow on `dev` and move `main` to the result. Then push a signed tag before you create the release. If you skip the tag, `gh release create` makes an unsigned one, and the `publish` workflow rejects it. For version 1.2.3, run this on the commit you want to release:

```sh
git tag -s v1.2.3 -m 1.2.3
git push origin v1.2.3
gh release create v1.2.3 --verify-tag --title 1.2.3 --notes-file notes.md
```

For an alpha, add `--prerelease`, so that npm tags the version `alpha` and not `latest`.

## Sign off

Contributions are accepted under the [Developer Certificate of Origin](https://developercertificate.org/). Sign each commit:

```sh
git commit -s
```
