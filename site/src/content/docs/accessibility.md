---
title: Accessibility
---

A figure carries its words with it, and the check refuses the ones that would be hard to read.

## Alt text

`meta.alt` is what a reader who cannot see the figure needs. It goes into the HTML snippet, and the check refuses an empty one.

The build also writes a `.md` file with the title, the alt text, a short description, and lists of the parts, groups, connections, steps and notes.

## Text and contrast

The check refuses text that shows under 13 px, and colours with too little contrast against their background. There is no flag that silences a finding.

## Small screens

The 320 px figure is a second layout with its own placement. The HTML snippet serves it when the screen is too narrow for the wide one.

## Motion

Motion is shown only to readers who have not asked their system to reduce it. The build writes a `.still.svg` copy of each moving figure, and the HTML snippet serves that copy to everyone else. Keep both files beside the page.
