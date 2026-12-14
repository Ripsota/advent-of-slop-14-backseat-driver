# Backseat Driver — Advent of AI Slop (Day 14)

A cheerful Christmas Eve sleigh-command game built for Day 14 of [Advent of AI Slop](https://advent-of-slop.quesma.com).

You play as Santa Claus riding in the back of the sleigh, shouting orders through your megaphone to Rudolph and the reindeer team while reading advance Elf Lookout warnings to dodge hazards and drop **12 gifts** into glowing chimneys before the **75-second** midnight deadline.

## How to play

- **Shout commands (optional Microphone mode)** or use the on-screen megaphone buttons / keyboard:
  - **UP / CLIMB** (`W` / `↑` / say `"up"` or `"climb"`): Fly to a higher lane (`HIGH` / `MID` / `LOW`).
  - **DOWN / DIVE** (`S` / `↓` / say `"down"` or `"dive"`): Drop to a lower lane.
  - **DROP GIFT** (`Space` / say `"drop"` or `"present"`): Release a parachuting gift into a chimney.
  - **FASTER / MUSH** (`D` / `→` / say `"faster"` or `"mush"`): Speed up to beat the clock.
  - **SLOW / WHOA** (`A` / `←` / say `"slow"` or `"whoa"`): Steady the sleigh for tricky chimney drops.
- **Elf Lookout**: Displays upcoming obstacles (giant spruce trees, clocktower spires, thunder snowclouds, parade balloons, startled owls, tinsel sky banners) and target chimneys **before** they enter the screen.

## Sources

- **Graphics & Animations**: Procedurally drawn in-browser with the [HTML5 Canvas 2D API](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API). No external images or sprites.
- **Audio**: Procedurally synthesized in-browser with the [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API). No external sound files.
- **Voice Commands**: Browser-native [Web Speech API (`SpeechRecognition`)](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition) and microphone level metering via `AnalyserNode`.
- **Template**: Built from [QuesmaOrg/advent-of-slop-template](https://github.com/QuesmaOrg/advent-of-slop-template) using Vite and TypeScript.

## How it was made

- **Agent**: Antigravity
- **Model**: Gemini 4 Hydrogen (High)
- **Tokens used**: Not exposed directly inside the agent session environment.
