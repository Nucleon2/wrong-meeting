# Lane: interface (Sonnet)
Own `src/ui/**`, `public/fonts/**` (only fonts from the `@fontsource` npm packages), `dev/ui.html` + `dev/ui.ts`. Dev port 5186.

Implement the `Ui` interface from `src/contracts.ts`, exported as `createUi()` from `src/ui/index.ts`. Plain TypeScript and CSS, no framework.

The interface is made of **printed office stationery lying on a film set**, never app chrome: a clip-on name badge, a yellow legal pad, carbon-copy forms, rubber stamps, a visitor log, index cards, a laminated lift button panel. Cream paper, ink, deep green, brass, one alarm red. No glass panels, gradients, glows, pills, emoji or cards-in-a-grid.

- **Title**: the visitor badge ("HELLO my name is ~~J. Harlow~~") over the live 3D title shot, with three choices: The Climb, Daily Meeting, Right Meeting. One line that says the real problem plainly.
- **Meeting HUD**: large readable caption for who is speaking, the question, one answer box that takes typing straight away plus a mic button with live level, the silence timer, and the four moves (Breathe, Sip water, Ask it back, Own it) with number keys. Nerves as a heart trace, suspicion as a security guard's visitor form filling with ticks. Keep the middle of the screen clear: the room is the star.
- **Notebook**: legal pad that slides in (Tab), handwriting font, clues and every claim you have made, contradicted ones crossed out in red. New claims visibly write themselves in. When nerves are high the writing blurs.
- **Slides**: `drawSlide(slide, canvas)` paints convincing bad corporate slides at 1600x900: bullets, charts, a matrix, an org chart, a quote over a photo, a table, a pointless Venn diagram. They must read well across a room and look like a real 2010s deck template by Vantage & Pell.
- **Papers**: `drawPaper(kind, clue, canvas)` for whiteboard, printer page, calendar, sticky note, fridge note, directory.
- **Results**: caught gives an incident report typed up from your own words with a red stamp and one big "Try again" (Enter). Survived gives a new, sillier job title and the lift button lighting up. Daily result has a shareable text and picture. Right Meeting gives an honest report of measured numbers.
- **Settings**: volume, captions, reduced motion, quality, mic. Works at 1366x768, 1920x1080 and on a phone in portrait. Keyboard only works throughout. Contrast is readable over any scene.

Build `dev/ui.html` showing every state with fake data over a dark still, screenshot each state at 1600x900 and 390x844, and look at them critically.
