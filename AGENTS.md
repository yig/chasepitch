# AGENTS.md

Notes for coding agents working on this demo. See `README.md` for what it does
from a user's point of view.

## Purpose

This is a research sandbox for relative-pitch perception experiments. New
experiments are added over time. Usually each one is a new option, mode or cue
that can be turned on and compared against the existing behavior. Favor
additions that can be toggled and leave current defaults alone, unless asked
to change them.

## Layout and constraints

- `index.html` holds everything: CSS, markup for the control panel, and one
  inline `<script>`. Keep it that way unless a piece is clearly reusable (as
  `sf2.js` is).
- Use vanilla JS and the Web Audio API. Don't add dependencies, a bundler or a
  build step. The page must work when served by `python3 -m http.server`.
- `sf2.js` defines globals (`parseSF2`, `sf2RegionsFor`, `sf2Rate`) and
  exports them under CommonJS, so it can be tested in Node:
  `node -e "const s=require('./sf2.js'); ..."`.
- Don't modify or re-encode `TimGM6mb.sf2`.

## How the code is organized (index.html script)

- **State and pitch mapping.** `state` holds the line and pointer positions as
  normalized y (0 = top). `yToMidi` and `midiToY` map y to the
  `lo`..`hi` MIDI range, optionally snapped to semitones. Pitches are
  fractional MIDI numbers everywhere; convert with `midiToFreq` only at the
  audio boundary.
- **Audio graph.** `initAudio` runs lazily on the first Start. Each voice
  (`line`, `mouse`) is built as: `osc → oscGain → gain → pan → master`.
  - `gain` is the voice envelope and volume.
  - `oscGain` mutes the synth when a SoundFont instrument is selected; the
    sample sources also feed `gain`.
  - `pan` is used for the stereo split.

  The chain after the voices is `master → trem → compressor → destination`.
  `trem` is the beat-cue tremolo, driven by `lfo → lfoDepth → trem.gain`. It
  sits after the mix, so it affects both voices.
- **Two playback modes.**
  - *Continuous:* `updateContinuous()` sets targets with `setTargetAtTime`.
    It's called from every pointer event and every relevant control change.
    Sampled instruments stay as looping sources; `holdSample` bends their
    playback rate and crossfades when the pitch leaves a sample's key range.
  - *Tempo:* a lookahead scheduler (`scheduler`, every 25 ms, 100 ms ahead)
    schedules envelopes per beat, and `voicesForBeat` picks which voices play.
    Changes take effect on the next scheduled beat. `flashes` drives the
    visual pulse.
    With *Legato crossfade* at 100% note length, `scheduleLegatoNote`
    instead gives each note its own oscillator or sample sources and
    envelope, straight into the voice's `pan` (bypassing `gain`). Notes
    crossfade around each beat, and synth notes start in phase with the note
    they follow. Pending ones live in `legatoNotes`, which `silenceAll` stops.
- **Drawing.** `draw()` runs every animation frame. It draws the grid, the
  line and the pointer, rebuilds the readout HTML, and calls
  `updateBeatCue()`. Per-frame audio updates (like the tremolo) belong there.
- **Controls.** Controls are plain elements looked up by id with `$()`. Read
  their values live where they're needed; don't mirror them into `state`. To
  add a control:
  1. Add a `<label>` in the right `<fieldset>`, with a `.tip` span whose
     `data-tip` explains it in plain language.
  2. If it has an `<output>`, add a formatter in `bindOutputs()`.
  3. Hook its `input`/`change` event to `updateContinuous` or a specific
     `apply*` function.
- **Theming.** Colors are CSS custom properties on `:root`, with dark-mode
  overrides. The canvas reads them with `css('--name')`. Add new colors as
  tokens in both blocks.

## How map.html differs

`map.html` started as a copy of `xy.html`. Cues are listed in `CUES`; `cuePos(cue, voice)` gives
0..1 along the cue's range (null when off), and `voiceMidi`, `voicePan`,
`voiceDb` and `voiceFormants` turn that into sound values. To add a cue, add
its `<name>Axis` select, `<name>Rev` checkbox and `<name>Opts` container, then
apply it in `applyCues()`. After the envelope, each voice runs
`gain → bus → tone → mix → (dry | formants → wet) → level → pan → master`;
legato notes join at `bus`. The breath cue's noise joins at `mix` and has its own
copy of every envelope (`noiseEnv`), so schedule both whenever you add a note
path. The compressor is only a limiter there, so that it doesn't
flatten the volume cue.

With *Start notes with l/r* in tempo mode, `scheduleOnset` automates the mouth
shape (`mouthParams`) for each note, and `applyCues` leaves those parameters
alone until it is turned off.

Every control in the panel is saved in the URL hash under its element id
(`settingsHash`, `readLink`), so renaming an id or a select value breaks
links people have already shared.

## Gotchas

- An `AudioContext` can only start after a user gesture. Every audio path
  must handle `ac === null` before the first Start.
- If you switch modes or sounds, cancel or release what's already scheduled
  (`silenceAll`, `releaseHeld`). Otherwise notes leak.
- Many GM instruments have built-in vibrato or decay. That matters for pitch
  experiments, which is why the instrument list is split by `SUSTAINED`.
- The layout collapses to one column under 700 px. Keep new UI usable at
  phone width.

## Verifying changes

There are no automated tests. Serve the folder, open it in a browser, press
Start, and try the change in both continuous and tempo modes, with both a
synth wave and a SoundFont instrument. Check the browser console for errors.

## Commits

Make one commit per experiment or feature. Use an imperative subject
("Add stereo split option") and a short body that explains the perceptual
reason for the change, not only the mechanics.
