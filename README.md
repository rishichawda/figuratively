# guide-figure

Turns a small JSON spec into a self-contained SVG figure with drawn objects, computed spacing and embedded fonts.

Early development.

```sh
npm install
npm run check
```

Build the example figure:

```sh
npm run build
node dist/cli.js build examples/scale-out-lab.json --out out
```

Contributions are signed off under the Developer Certificate of Origin (`git commit -s`).
