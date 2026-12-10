# Mascot sketches, round 1

A mortarboard that is also a face: eyes on the board, a triangle nose on its front corner, the cap as the body, the tail out of the base.

- `mark-fox-*.svg`: the favourite. `line`, `colour`, `animated` (hop with squash and stretch, blink, tail wag, ear twitch; the animation is inside the file and stops for reduced motion).
- `mark-pup`, `mark-cat`, `mark-bear`: other animals on the same skeleton.
- `app-icon-*.svg`, `mark-mono.svg`: icon tiles and a one-colour outline.
- `view-*.svg`: tab icons with the same face.
- `generate.py` rebuilds all of them (`python3 generate.py` writes to `files/`).

## Round 2 (`round2/`)

Mouse first, then fox. Sharp corners on the board and body, a flat triangle nose across the board's front corner, one uniform hat colour, a short wide hat-shaped body in three variants (`wide`, `flare`, `bowl`), and the mouse's tail is a graduation tassel. `core-*.svg` is the identity reduced to a nose on an angle with two dots. `view-*.svg` are the tab icons (stats is a pie whose top quarter is the nose; settings has eyes on the top two lines and the nose on the bottom one).

## Round 3 (`round3/`)

Hat rebuilt from reference mortarboards: a wide flat board (about 2.2 to 1), a crown narrower than the board with straight sides and a curved bottom (`cap`, `wide`, `short` widths), one tint for the whole hat, and outline, eyes and nose in one colour. `outline` has the tint inside a coloured outline; `solid` leaves a gap under the board and uses a darker shade for eyes and nose. Mouse with a tassel tail is the main animal; fox is the alternative.

## Round 4 (`round4/`)

From the owner's sketch: board about 1.5 to 1, crown width between cap and wide (`b`; `a` and `c` either side), a bigger nose whose two sides are not identical, eyes well inside the board, and tab icons whose eyes keep clear of the lines. `generate.py` imports shared helpers from `base.py` (a copy of round 3's generator).

## Round 5 (`round5/`)

Corrections: stats is Pac-Man facing up with the two eyes and nose inside his mouth; every tab icon is left-right symmetric except tick, calendar and settings; mail eyes are round dots; the nose is a symmetric triangle everywhere; the fox tail is a plain blob.

## Round 6 (`round6/`)

Crown B fixed. Mouse leads in outline; solid mouse gets lighter inner ears with a gap between ear and board; fox is solid in calmer hues (`clay`, `rust`, `sand`) instead of Flexoki orange; the tick has a wider angle with the eyes on its bisector.
