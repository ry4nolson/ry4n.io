---
title: "the melody hiding in a metal riff"
date: 2026-12-19
tags: [guitars]
description: "panic hysteric and laid to rest don't share notes, tuning, or time signature. they still sound related. here's why."
featured: true
---

i've never been able to put this one into words. i just felt it.

i was watching Brandon Ellis's playthrough of ["Panic Hysteric" by The Black Dahlia Murder](https://www.youtube.com/watch?v=oqIRma4aJkw) and the opening riff made me think of the one that comes in around [3:04 of "Laid to Rest" by Lamb of God](https://www.youtube.com/watch?v=7ukEcQ_H774&t=184s).

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin:2rem 0">
<iframe style="width:100%;aspect-ratio:16/9;border:0;border-radius:16px" src="https://www.youtube-nocookie.com/embed/oqIRma4aJkw" title="Panic Hysteric guitar playthrough by Brandon Ellis" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
<iframe style="width:100%;aspect-ratio:16/9;border:0;border-radius:16px" src="https://www.youtube-nocookie.com/embed/7ukEcQ_H774?start=184" title="Lamb of God, Laid to Rest, starting at 3:04" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
</div>

different notes. pretty sure they're not even counted the same. but they move the same way, and i wanted to know why.

full disclosure: i'm not a theory guy. i heard it, couldn't explain it, and asked ChatGPT to break down why. Claude wrote this up and built the players. i checked the tabs against the transcriptions and fixed what the robots got wrong. the hearing it part was me.

## on paper, they shouldn't match

| | Panic Hysteric | Laid to Rest |
|---|---|---|
| band | The Black Dahlia Murder | Lamb of God |
| album | *Servitude* (2024) | *Ashes of the Wake* (2004) |
| tuning | C standard | Drop D |
| time signature | 3/4 | 12/8 |
| where it starts | C minor | D, leaning Phrygian |

then you look at the tab and it's obvious. this is just the two strings each riff uses.

```tab
title: the first twelve notes. hit play on either one.
riffs:
  - name: Panic Hysteric
    by: The Black Dahlia Murder
    tuning: C standard
    meter: 3/4
    bpm: 220
    tab: "5:7> 6:3 6:0 6:3 5:7> 6:3 | 6:7> 6:3 6:0 6:3 6:7> 6:3"
  - name: Laid to Rest
    by: Lamb of God
    tuning: Drop D
    meter: 12/8
    bpm: 133
    tab: "5:5> 6:5 6:0 6:5 5:5> 6:5 | 5:5> 6:5 6:0 6:5 5:5> 6:5"
caption: orange notes are the accents that ring. the ghosted ones are palm muted. tempos are from the tabs. use the speed slider if that's too fast.
```

the frets are different. the shape isn't. high note, down to a fretted note on the low string, open string, fretted note, back up to the high note, then one more low note that sets up the next lap. even the palm muting lands in the same spots.

## the rhythm under the rhythm

it's a six-note cell with accents on notes one and five. forget the pitches and just watch the picking hand.

```tab
title: same six notes, counted two ways
riffs:
  - name: The picking hand
    by: one cell, played twice
    tuning: C standard
    meter: 3/4
    meters: [12/8]
    bpm: 150
    tab: "5:7> 6:3 6:0 6:3 5:7> 6:3 | 5:7> 6:3 6:0 6:3 5:7> 6:3"
caption: turn on the click and flip between 3/4 and 12/8. same notes, same speed. the only thing that moves is where the beat lands.
```

`>` is an accented note that rings. the dots are palm-muted chugs.

in *Panic Hysteric* those six eighth notes are one full bar of 3/4, so the accents land on beats one and three. nice and square.

in *Laid to Rest* two of those cells make one bar of 12/8. 12/8 wants to be felt in groups of three, but the accents are four eighths apart, then two. they fight the beat instead of sitting on it. that's the syncopation.

the part i like best is the double hit when it loops around:

```text
HIGH low low low | HIGH low | HIGH low low low | HIGH low
                   ^          ^
```

nobody's adding a note there. the last two notes of one cell and the first two of the next just happen to be the same pair. that's the "da... da-da... da-da..." that gets stuck in my head.

## the part i was actually hearing

when i listen to *Laid to Rest* there's a melody sitting on top of the riff. i don't need the chugs to recognize it. i can hum the accents like a second instrument is playing them.

so i pulled the accents out.

```tab
title: the hidden melody. try "accents only", then "hum the melody".
mixer: true
riffs:
  - name: Panic Hysteric
    by: The Black Dahlia Murder
    tuning: C standard
    meter: 3/4
    bpm: 220
    parts:
      - label: first half
        tab: "5:7> 6:3 6:0 6:3 5:7> 6:3 | 6:7> 6:3 6:0 6:3 6:7> 6:3 | 5:5> 6:3 6:0 6:3 5:5> 6:3 | 5:3> 6:3 6:0 6:3 5:3> 6:3 | 5:7> 6:3 6:0 6:3 5:7> 6:3 | 6:7> 6:3 6:0 6:3 6:7> 6:3 | 5:5> 6:3 6:0 6:3 5:5> 6:3 | 5:3> 6:3 6:0 6:3 5:3> 6:3"
        note: "accents: C, G, Bb, Ab, twice. bars 2 to 9 of the transcription."
      - label: second half
        tab: "5:7> 6:3 6:0 6:3 5:7> 6:3 | 5:6> 5:3 5:0 5:3 5:6> 5:3 | 4:5> 5:3 5:0 5:3 4:5> 5:3 | 4:4> 5:3 5:0 5:3 4:4> 5:3 | 4:7> 5:3 5:0 5:3 4:7> 5:3 | 5:6> 5:3 5:0 5:3 5:6> 5:3 | 4:5> 5:3 5:0 5:3 4:5> 5:3 | 4:4> 5:3 5:0 5:3 4:4> 5:3"
        note: "it moves up a string. accents: C, B, Eb, D, F, B, Eb, D. bars 10 to 17."
  - name: Laid to Rest
    by: Lamb of God
    note: "accents: D, Eb, Bb, A. bars 118 to 121 of the transcription."
    tuning: Drop D
    meter: 12/8
    bpm: 133
    tab: "5:5> 6:5 6:0 6:5 5:5> 6:5 | 5:5> 6:5 6:0 6:5 5:5> 6:5 | 5:6> 6:5 6:0 6:5 5:6> 6:5 | 5:6> 6:5 6:0 6:5 5:6> 6:5 | 6:8> 6:7 6:5 6:7 6:8> 6:7 | 6:8> 6:7 6:5 6:7 6:8> 6:7 | 5:0> 6:5 6:1 6:0 5:0> 6:1 | 5:0> 6:5 6:1 6:0 5:0> 6:1"
caption: both are straight from the tabs.
```

per the transcriptions, Brandon moves the high note through C, G, Bb and Ab in the first few phrases of *Panic Hysteric*. then the whole figure jumps up a string and the melody goes somewhere else. Lamb of God gives each note a whole bar. D, up a half step to Eb, then the whole thing drops to the low string with Bb on top, then an open A over a different low pattern.

that's a big part of why they feel different. Black Dahlia changes the accent every cell. Lamb of God parks on an idea before it moves.

harmony too. the Black Dahlia cell keeps hitting a minor third (C down to Eb), so it sounds minor. the Lamb of God cell is a fourth (D down to G), which is more open, and the D to Eb move is that flat-second Phrygian thing.

same rhythm. different melody. different feel.

## the hidden rhythm

i found this next part by accident, while actually learning to play the damn thing.

the first half of the *Laid to Rest* riff is friendly. the chugs are on the low D string and the melody is on the A string. my palm sits on one string and the other one rings.

then it gets to the 8-7-5 part and everything is on the same string. the note i'm letting ring and the notes i'm palm muting are right next to each other. my picking hand has to mute, unmute, mute again, every eighth note, without slowing down. it was giving me hell.

so i took my fretting hand out of the equation and practiced the picking pattern on a single note.

and there it was again.

```text
    >           >
D |-8--8--8--8--8--8-|
       PM PM PM    PM
```

same note six times. no melody at all. it still sounded like the riff. or at least like the riff's rhythm.

so the melody isn't only standing out because it's a different pitch. some of it is just how each note gets hit.

here's the experiment. same two bars, four ways. the first bar is the two-string version, the second is the 8-7-5 part.

```tab
kind: experiment
title: one riff, four ways. switch while it plays.
name: Laid to Rest
by: Lamb of God, slowed down
tuning: Drop D
meter: 12/8
bpm: 105
tab: "5:6> 6:5 6:0 6:5 5:6> 6:5 | 5:6> 6:5 6:0 6:5 5:6> 6:5 | 6:8> 6:7 6:5 6:7 6:8> 6:7 | 6:8> 6:7 6:5 6:7 6:8> 6:7"
one: "6:8"
caption: this is the sampled guitar for now. i haven't recorded my own takes of this yet, so treat it as an experiment, not proof. bars 119 and 120 of the transcription.
```

if i'm right, three should still feel like the riff and four shouldn't. four is just eighth notes.

one thing i want to be careful about. three is not the melody. the melody is gone the second every note is the same pitch. what's left is the accent pattern, the one and five from earlier. it's the rhythm the melody was riding on.

as far as i can tell there are four ways to make a note stick out:

- **pitch:** it's higher or lower than the notes around it. that's what the last section was about.
- **tone:** it sounds different. an open note is bright, a palm-muted one is a dull thud.
- **length:** it lasts longer. the open notes ring. the muted ones are dead right away.
- **volume:** it's louder.

the two-string half of the riff uses all of them at once, which is why it's easy to hear and easy to play. the 8-7-5 half loses the second string, so the picking hand has to do more of the separating. one note mode takes pitch away completely. all that's left is tone and length, and that's still enough to hear two parts. mute everything and there's nothing left to tell the notes apart.

the first half of this post was about a melody hiding inside a riff. this is a rhythm that's still there after you take the melody out. the picking hand is basically arranging the riff.

## what it's called

turns out there are names for all of this.

- **pedal tone:** a note that keeps coming back while everything else moves. in metal it's usually a low palm-muted note. these riffs use a little low pattern, not just one note.
- **compound melody:** one part that sounds like two, because it jumps between registers. the guitar is playing the tune and the backing at the same time.
- **rhythmic motif:** a rhythm or accent pattern you can still recognize when the notes change.
- **melodic contour:** the shape of the melody. up, down, or staying put.
- **articulation:** how a note gets played. picked hard, picked soft, palm muted, left to ring.
- **timbral contrast:** two sounds with a different tone. the thud of a palm mute against the ring of an open note.
- **agogic accent:** a note that stands out because it lasts longer, not because it's louder. the open notes in these riffs ring past the chugs around them.
- **auditory streaming:** your ear sorting one line of notes into separate parts. it'll use pitch, tone, length or volume, whatever it can get.

none of that is new. what was new for me was seeing them all stacked up in two songs i already knew.

## using it

here's what i'm taking from this. start with the melody, not the chug.

write four notes. give them an accent pattern. fill the gaps with palm-muted notes on a lower string. once that works, change a note or two, move it to another string, mess with the chugs.

```tab
kind: builder
title: build one
tuning: C standard
meter: 3/4
meters: [12/8]
bpm: 170
high: 5
low: 6
accents: [7, 10, 9, 5]
chug: 3
caption: pick four notes on the F string. the chugs fill in on the low C string. "roll" only picks from C minor, so it won't go too far off the rails.
```

you're not trying to make a pile of chugs sound melodic after the fact. the melody was there first.

good test: play only the accents. if you can still tell what riff it is, you've got something.

that's why i like learning theory as a guitar player. it doesn't tell me what sounds good. my ears already handle that. it tells me why, and how to do it on purpose.

i heard the connection long before i could explain it. now i can.

---

## references

- [Brandon Ellis's Panic Hysteric playthrough](https://www.youtube.com/watch?v=oqIRma4aJkw)
- [Panic Hysteric transcription (Songsterr, Brandon Ellis track)](https://www.songsterr.com/a/wsa/black-dahlia-murder-panic-hysteric-tab-s744520)
- [Laid to Rest transcription (Songsterr, Mark Morton rhythm track, measure 106 on)](https://www.songsterr.com/a/wsa/lamb-of-god-laid-to-rest-tab-s12062t1)
- [Guitar World: using an open-string pedal tone to build heavy single-note riffs](https://www.guitarworld.com/lessons/metal-life-how-use-open-string-pedal-tone-build-heavy-single-note-riffs)

*this is based on transcriptions and my ears. i'm not saying either band was influenced by the other or that this is what the guitarists were thinking.*

*the players use distortion guitar samples from the FluidR3 GM (CC BY 3.0) and MusyngKite (CC BY-SA 3.0) soundfonts, via [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts).*
