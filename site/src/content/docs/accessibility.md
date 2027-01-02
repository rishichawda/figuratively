---
title: Accessibility
---

Every figure comes with alt text and a written description, and `check` fails if the words in the figure would be hard to read.

## Alt text

`meta.alt` is for readers who can't see the figure, so write what they need to know from it. It goes into the HTML snippet, and `check` fails if it is empty.

The build also writes a `.md` file with the title, the alt text, a short description, and lists of the parts, groups, connections, steps and notes.

## Text and contrast

`check` fails if any text would show at less than 13 px, or if a colour has too little contrast with its background. There is no flag to turn a finding off.

## Small screens

The 320 px figure has a layout of its own, made for a narrow screen. The HTML snippet shows it when the screen is too narrow for the wide one.

## Motion

Some readers have set their system to reduce motion, and they get a still figure. The build writes a `.still.svg` copy of each moving figure for them, and the HTML snippet picks it when it is needed. Keep both files next to the page.
