---
title: "The Melody Hidden Inside a Metal Riff: Panic Hysteric vs. Laid to Rest"
date: 2026-12-19
tags: [guitars]
description: "Two riffs from The Black Dahlia Murder and Lamb of God led me to a music theory discovery about rhythm, melody, pedal tones, and why some metal riffs just feel related."
featured: true
---

I've never been able to put this into words before. I just felt it.

I was watching Brandon Ellis's guitar playthrough of ["Panic Hysteric" by The Black Dahlia Murder](https://www.youtube.com/watch?v=oqIRma4aJkw) when the opening riff reminded me of something: the riff that comes in around [3:04 of "Laid to Rest" by Lamb of God](https://www.youtube.com/watch?v=7ukEcQ_H774&t=184s).

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin:2rem 0">
<iframe style="width:100%;aspect-ratio:16/9;border:0;border-radius:16px" src="https://www.youtube-nocookie.com/embed/oqIRma4aJkw" title="Panic Hysteric guitar playthrough by Brandon Ellis" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
<iframe style="width:100%;aspect-ratio:16/9;border:0;border-radius:16px" src="https://www.youtube-nocookie.com/embed/7ukEcQ_H774?start=184" title="Lamb of God, Laid to Rest, starting at 3:04" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
</div>


I knew they weren't playing the same notes. I didn't think they were even counting the rhythm the same way. But something about the way the riffs moved felt remarkably similar.

I wanted to know why.

## Two riffs that shouldn't sound so similar

On paper, these riffs have some pretty significant differences.

| | Panic Hysteric | Laid to Rest |
|---|---|---|
| Band | The Black Dahlia Murder | Lamb of God |
| Album | *Servitude* (2024) | *Ashes of the Wake* (2004) |
| Guitar tuning | C standard | Drop D |
| Time signature | 3/4 | 12/8 |
| Initial tonal center | C minor | D, with Phrygian characteristics |

What they have in common becomes obvious when you look at their first six notes in tablature. I've included just the two strings being used here.

```tab
title: the first six notes. hit play on either one.
riffs:
  - name: Panic Hysteric
    by: The Black Dahlia Murder
    tuning: C standard
    meter: 3/4
    bpm: 200
    tab: "5:7> 6:3 6:0 6:3 5:7> 6:3"
  - name: Laid to Rest
    by: Lamb of God
    tuning: Drop D
    meter: 12/8
    bpm: 115
    tab: "5:5> 6:5 6:0 6:5 5:5> 6:5"
caption: Orange notes are the accents that ring. The ghosted ones are palm muted. Tempos are my best guess by ear, use the speed slider.
```

The frets are different, but look at where the notes are on the strings. Both figures begin with a higher note, move down to a fretted note and an open lower string, then return to the higher note. The same two notes at the end of the figure set up the next repetition.

Even the selective palm muting is remarkably similar.

## The rhythm underneath the rhythm

The main idea is a repeating six-note cell with accents on the first and fifth subdivisions. If I ignore the pitches and think only about what my picking hand is doing, I get this:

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
caption: Turn on the click and flip between 3/4 and 12/8. The notes don't change, the eighth notes stay the same speed. Only where the beat lands moves.
```

The `>` represents an accented, ringing note, while the dots represent the muted notes underneath it.

In *Panic Hysteric*, those six eighth notes form a complete measure of 3/4. The accents fall on beats one and three. In *Laid to Rest*, two six-note figures fit into one measure of 12/8, where the beats are normally divided into three subdivisions instead of two.

So even though the notes are equally spaced within each figure, the accents create a different relationship with the beat. The Lamb of God riff has a syncopated sound that comes from opposing the regular compound-meter grouping with accents spaced four and then two eighth notes apart.

What I find especially cool is the little double hit I hear as the pattern repeats:

```text
HIGH low low low | HIGH low | HIGH low low low | HIGH low
                   ^          ^
```

There isn't an extra note being inserted. The last two-note pair and the first two notes of the next figure happen to repeat. That gives it the little "da... da-da... da-da..." quality that sticks in my head.

## The part I was really hearing

Here's the thing that made this whole exercise click for me: when I listen to the *Laid to Rest* riff, I can hear what feels like a separate melody on top of it. I don't have to hear every palm-muted note to recognize the riff.

I can hum the accents almost as though they're being performed by a second instrument.

The transcriptions show that Brandon changes the higher accented pitches through C, G, B-flat and A-flat in the opening phrases of *Panic Hysteric*. Lamb of God, on the other hand, repeats its D-centered figure before moving the accented note up a half step to E-flat, then develops the phrase with other lower-register variations.

Here's a simplified picture of the accented notes alone. Each label below represents a melodic pitch that is struck twice within a six-note figure.

```tab
title: the hidden melody. try "accents only", then "hum the melody".
mixer: true
riffs:
  - name: Panic Hysteric
    by: The Black Dahlia Murder
    note: "accents: C, G, Bb, Ab"
    tuning: C standard
    meter: 3/4
    bpm: 200
    tab: "5:7> 6:3 6:0 6:3 5:7> 6:3 | 5:2> 6:3 6:0 6:3 5:2> 6:3 | 5:5> 6:3 6:0 6:3 5:5> 6:3 | 5:3> 6:3 6:0 6:3 5:3> 6:3"
  - name: Laid to Rest
    by: Lamb of God
    note: "accents: D, D, Eb, Eb"
    tuning: Drop D
    meter: 12/8
    bpm: 115
    tab: "5:5> 6:5 6:0 6:5 5:5> 6:5 | 5:5> 6:5 6:0 6:5 5:5> 6:5 | 5:6> 6:5 6:0 6:5 5:6> 6:5 | 5:6> 6:5 6:0 6:5 5:6> 6:5"
caption: Simplified. I kept the same low figure under every accent so the melody is the only thing moving, the real parts vary more than this.
```

That's part of why the two riffs have different personalities. Black Dahlia changes the accents more frequently, while Lamb of God lets a melodic idea settle in before moving to the next one.

Harmonically, the recurring minor third in the Black Dahlia figure establishes its minor quality. In Lamb of God's first figure, the recurring fourth produces a more open sound, while shifting from D to E-flat introduces the characteristic flat-second tension of Phrygian harmony.

Same rhythmic framework. Different melody. Different harmonic character.

## Putting a name to it

There are several music theory concepts at work here.

- **Pedal tone:** A pitch that persists or repeats while other notes change around it. In metal, it's often a low note played with palm muting. These riffs also use a recurring low-note pattern rather than only a single pedal note.
- **Compound melody:** One instrumental part suggests two melodic or rhythmic layers by moving between different registers. Think of it as your guitar doing double duty, playing both the tune and its accompaniment.
- **Rhythmic motif:** A recognizable pattern of durations or accents that stays identifiable even when the notes change.
- **Melodic contour:** The shape of the melody as the pitches rise, fall or repeat.

The individual concepts aren't new. What was new to me was recognizing how they worked together in two songs I've been listening to.

## Other riffs to listen to

Once I started thinking about metal riffs this way, I wanted to see where else the same basic approach showed up. Not all of these use the same six-note pattern, but they are worth studying for the way a melody emerges from a rhythmic guitar part.

- **Lamb of God, "Ruin"** - The opening riff is another great example of higher accented notes against repetitive low D chugs. [Tab](https://www.guitartabs.cc/tabs/l/lamb_of_god/ruin_tab.html)
- **At the Gates, "Blinded by Fear"** - Listen to the main verse riff and its shifting melody above the low-string patterns. [Guitar playthrough with tab](https://www.youtube.com/watch?v=8kSszco5AqY)
- **As I Lay Dying, "Through Struggle"** - Around 0:46, a more extended melody emerges from the rhythmic accompaniment. [Guitar lesson](https://www.youtube.com/watch?v=NsZyqh5p0Jk)
- **Trivium, "Pull Harder on the Strings of Your Martyr"** - A great example of taking a heavy rhythmic pattern and making the upper notes stand out. [Guitar lesson](https://www.youtube.com/watch?v=39u9-jquQ6w)
- **Iron Maiden, "Wasted Years"** - This one reverses the idea: the high open E acts as the recurring pedal note while the other pitches move around it. [Intro riff lesson](https://guitarcontrol.com/learn-to-play-the-intro-riff-for-wasted-years-by-iron-maiden/)

## What this means for writing riffs

Here's the exercise I want to take away from this: start with a melody, not a chugging pattern.

Write four simple notes. Give them an interesting accent pattern. Then fill the spaces between them with palm-muted notes on a lower string. Once the melody and rhythm work together, change one or two pitches, move the figure to another string, or vary the accompaniment.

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
caption: Pick four notes on the F string. The chugs fill in on the low C string. "Roll" only picks notes from C minor so it won't go too far off the rails.
```

Instead of trying to make a complex riff melodic after the fact, you're building a riff around something that's already memorable.

If you can play only the accented notes and still recognize the riff, that's a pretty good sign that you've written something interesting.

That's what I love about learning music theory as a guitarist. I don't need it to tell me which music sounds good. My ears already do that. But it gives me a way to understand what I'm hearing and, more importantly, how to apply it to my own playing.

I was hearing the connection long before I could explain it.

Now I have the words for it.

---

## References

- [Brandon Ellis's Panic Hysteric playthrough](https://www.youtube.com/watch?v=oqIRma4aJkw)
- [Panic Hysteric guitar transcription (Songsterr, Brandon Ellis track)](https://www.songsterr.com/a/wsa/black-dahlia-murder-panic-hysteric-tab-s744520)
- [Laid to Rest guitar transcription (Songsterr, Mark Morton rhythm track, measure 106 onward)](https://www.songsterr.com/a/wsa/lamb-of-god-laid-to-rest-tab-s12062t1)
- [Guitar World: How to Use an Open-String Pedal Tone to Build Heavy Single-Note Riffs](https://www.guitarworld.com/lessons/metal-life-how-use-open-string-pedal-tone-build-heavy-single-note-riffs)

*The comparison is based on available guitar transcriptions and my listening impressions, not a claim about either band's songwriting influences or the guitarists' intentions.*
