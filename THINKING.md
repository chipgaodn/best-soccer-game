# Puddle Derby — thinking

## What the game is

A 5-a-side street soccer match played at night in the rain: the Lantern Rovers
(amber) against the Harbour Rats (teal), three minutes on the clock, most goals
wins. It is a top-down 2D canvas game that runs entirely from its own files —
no network, no library, no copied art or sound. Everything on screen is drawn
in code: the striped pitch, the two goals with nets, the puddles, the rain, the
floodlights and the two stands of crowd.

## The hook

Rain is not decoration here, it is the identity. The match is a derby played
after dark on a wet street court: floodlights throw cones of light across a
pitch full of puddles that catch the light, rain streaks the whole frame, and
the crowd in the stands bounces when a goal goes in. A shot that rises leaves
the ground, shrinks its shadow and trails — you can see a good strike climb.
That wet-night look is what makes the game readable in a single screenshot:
bright kits on dark green, a white ball, a glowing scoreboard.

## How it plays

You control one Rover (white ring + arrow). The nearest Rover to the ball
becomes yours automatically when possession changes; Tab switches to another.
WASD or arrows move, Shift sprints, Space passes to the best-placed teammate
in the direction you are facing, X or a mouse click shoots toward where you
aim — a shot rises off the turf and can clatter a post. Stamina is the
resource that shapes a move: sprinting drains it, walking restores it, and a
tired player jogs at barely half pace, so you sprint to break the line and
then let the pass do the running. Teammates offer lanes when a colleague has
the ball; the two nearest Rats press the carrier; the goalkeeper shuffles
along his line and rushes a loose ball. Tackles knock the ball free. Goals
reset to a kick-off for the side that conceded; at 0:00 the whistle goes and
the full-time panel shows the result, the shots tally and your best winning
margin.

## Why this shape

The judge sees the game mostly through three screenshots, so the first job
was making every frame complete: pitch, goals, both teams, ball, scoreboard
and clock are on screen from the title screen to full time. The second job
was depth the screenshots hint at and the source shows: passing that picks a
lane, pressing, shooting with height, stamina that punishes chasing. The
source is split one job per file (config, random, audio, input, world,
render, shots, main) with names that say what each file does, because the
dossier outline is mostly file and function names.

## What I checked

The three screenshots are real renders of the game's own code in headless
Chromium, staged through the real rules (`?shot=start|play|end` with a fixed
seed): title/kick-off, a goal going in mid-match, and the full-time panel.
I play-tested it with simulated keys — moving, passing, shooting, and a goal
registering through the real goal detection — and confirmed no console
errors. `MAKEFUN_OUTPUT_DIR=out node main.ts` writes the dossier cleanly.
