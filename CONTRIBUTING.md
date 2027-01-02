# Contributing

## Branches

`main` holds the released version: the site is built from it and the skill is installed from it. Open pull requests against `dev`. At a release, `main` moves to `dev` before the tag. A documentation fix that is true of the released version can go to `main` first, and is then merged into `dev`.

## Before a change

- Node 22.18 or later. An installed Google Chrome: the browser and video tests are skipped without it, and `ffmpeg` tests without `ffmpeg`.
- `npm install`, then `npm run check` (types, tests, build). It must pass.

## In a change

- A fix or a feature comes with a test that fails without it.
- Colours, sizes and spacing live in `src/theme/tokens.json`, not in the code.
- No switch that silences a finding of the lint gate.
- If figures look different, run `node scripts/gallery.ts` (about two minutes, needs Chrome) and look at the pictures. The tests fail while `gallery/` is out of date.
- After a change to `src/spec/types.ts`, run `npm run schema`.
- A new version of `figuratively-icons` has to be the same one in `package.json` and `site/package.json`. Then run `npm run outline` (needs Chrome), `npm run schema` and `node scripts/gallery.ts`.

## The built skill

`skills/figuratively/scripts`, `assets`, `examples` and `schema` there, `references/objects.txt` and the licence files are built from the source. Do not edit them, and do not commit them in a change: the `release` workflow builds and commits them. Bump the version in `package.json` and the plugin manifest before running it, since installed plugins only update on a new version, and run it before a version is announced. `npm run release:check` tells whether the committed files match the source.

## A release

Run the `release` workflow on `dev` and move `main` to the result. Then push a signed tag before making the release. Without one, `gh release create` makes a plain tag, and the `publish` workflow refuses it. For version 1.2.3, on the commit to release:

```sh
git tag -s v1.2.3 -m 1.2.3
git push origin v1.2.3
gh release create v1.2.3 --verify-tag --title 1.2.3 --notes-file notes.md
```

Add `--prerelease` for an alpha: npm then tags the version `alpha`, not `latest`.

## Sign off

Contributions are accepted under the [Developer Certificate of Origin](https://developercertificate.org/). Sign each commit:

```sh
git commit -s
```
