# Relative Pitch

A browser demo for exploring how well people can hear and match relative pitch.
Screen height maps to pitch. A horizontal **line** plays one pitch, and your
**pointer** plays another. Move the pointer until it matches the line, or drag
the line to a new height.

Part of the ShapeSonic2 demos.

## Try it online

- [Relative pitch](https://yig.github.io/chasepitch/): match a line's pitch.
- [Pitch + pan](https://yig.github.io/chasepitch/xy.html): find a point by pitch and stereo position.
- [Mapped cues](https://yig.github.io/chasepitch/map.html): choose what each direction sounds like, from pitch, pan, volume, vowel, L to R and breathiness.

Headphones are best for anything that uses stereo.

## Running it locally

There's no build step, but you need a local web server: browsers block
`fetch()` of the bundled SoundFont from a `file://` page.

```sh
python3 -m http.server
```

Then open <http://localhost:8000> and press **Start sound** (or Space).
Browsers only allow audio after a user gesture.

If you open `index.html` directly from disk, the synth voices still work. Use
**Load .sf2 file…** to load instruments by hand.

## What you can change

| Group | Options |
|---|---|
| Playback | **Continuous** (both pitches sound all the time and follow the pointer) or **With tempo** (separate notes on a beat). Tempo, beat pattern (together / alternate / line then three pointer notes), note length, legato crossfade (on by default: at 100% note length, notes crossfade in phase so a matched hand-off has no gap), glide (portamento), and stereo split (line left, pointer right, for headphones). |
| Pitch | Lowest and highest MIDI note on screen, snap to semitones, note grid, and a random line height. |
| Beat cue | An artificial tremolo that starts when the pointer gets close to the line. Its rate is proportional to the semitone distance and it stops at unison. Unlike acoustic beating, it behaves the same in every register. |
| Instruments | Synth waves (sine, triangle, square, sawtooth) or sampled instruments from a SoundFont. The instruments are grouped into sustained ones and ones whose notes fade. |
| Voices | On/off and volume for each voice. The pointer voice can sound while hovering, while the button is pressed, or always. |

Every option has a **?** tooltip that explains it. The readout in the top-left
corner shows both pitches (note name, cents, Hz), their difference in
semitones, the acoustic beat frequency, and the tremolo cue rate.

Keyboard: **Space** starts/stops the sound, **R** moves the line to a random height, **T** switches between continuous and tempo mode.

## Pitch + pan variant (`xy.html`)

`xy.html` is a copy where the line is replaced by a **target point**. Height
is still pitch, and horizontal position is stereo pan: each voice is panned by
its own x, so you can hear where the target is left/right as well as its
pitch. **Pan by x** (on by default) and **Pan range** control this.
**Pan relative to: Pointer** makes the pointer the center instead of the
screen: the pointer plays in the middle and the target sounds from the side
it lies on relative to the pointer; **Stereo
split** is disabled while pan by x is on, since both use the voices' panners.
Drag the target to move it in x and y; **R** moves it to a random point.

## Mapped cues variant (`map.html`)

`map.html` is a copy of `xy.html` where you choose what each direction sounds
like. Under **Mapping**, set each cue to up/down, left/right or off. Several
cues can share a direction. Each mapped cue has its own settings, including
**Reverse**:

| Cue | Settings |
|---|---|
| Pitch | Lowest and highest note, snap, note grid. When off, both voices play a **Fixed note**. |
| Pan | Relative to screen or pointer, range. |
| Volume | Range in dB between the quiet and loud ends. |
| Vowel | The vowel at each end, and **Even out loudness**, which keeps vowel changes from also being volume changes. |
| L to R | Glides from an l to an r. Also uses **Even out loudness**. With Vowel on, **Strength** sets how far it overrides the vowel. |
| Breathiness | From a clear voice toward a whisper. **Most breath** sets how far it goes: at 100% the note becomes pure whisper and its pitch is gone. |

L to R and Vowel only partly conflict. The ear tells l from r mostly by the
third resonance of the mouth (high for l, low for r), and tells vowels apart
mostly by the first two. At 0% strength, L to R changes only the third and
leaves the vowel's first two alone, except that r lowers a very high second
one (as in "ee"). At 100% all three belong to the l or r, and the vowel is gone.
A held l is harder to recognize than a held r, because in speech much of what
identifies an l is the movement into the next vowel. In tempo mode, **Start
notes with l/r** adds that movement: every note goes from the l or r into the
vowel, as in "la" and "ra" ("ah" if Vowel is off). Then **Strength** doesn't
apply, because the consonant and the vowel take turns.

Drag the target to move it, or click it (or press **R**) for a random one.

The part of the address after `#` always holds every setting and the target
position. Send the address, or press **Copy link to these settings**, and it
opens the same way for someone else. Share links from the
[online version](https://yig.github.io/chasepitch/map.html): a `localhost`
link only works for people serving this folder themselves on the same port. A SoundFont you loaded by hand isn't included in the link.

It starts as pitch on up/down and pan on left/right, like `xy.html`. Both
voices default to sawtooth, because vowels need overtones to shape: they're
inaudible on a sine and weak on a triangle. Vowels are also clearer on low
notes, so try lowering **Highest note** when combining pitch and vowel.

## Files

- `index.html`: the whole demo (UI, audio engine, drawing).
- `sf2.js`: a minimal SoundFont 2 parser. It flattens presets into playable
  regions and ignores envelopes, filters and modulators.
- `TimGM6mb.sf2`: a General MIDI SoundFont by Tim Brechbill, offered free at
  <https://timbrechbill.com/saxguru/Timidity.php>.
