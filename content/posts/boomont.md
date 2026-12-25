---
title: "boomont: beaumont with the boring parts cut out"
date: 2026-12-25
tags: [code]
type: post
description: "a driving game made out of the real beaumont, texas. twelve pieces of the city, more than 150 renamed streets, and a gps with a favorite road."
image: /screenshots/boomont/post/hell.webp
---

boomont is a driving game that runs in your browser. it's beaumont, texas, cut into pieces and put back together wrong. it's free and there's nothing to install.

[play it](https://boomont.beard.workers.dev). or [watch it play itself](https://boomont.beard.workers.dev/?demo).

## it started as gta

i've played gta since the original. that one looked straight down at the street, and so does this one until you change the view.

on december 4 i told claude i wanted to make a gta style game based on beaumont. real map data, local news stories for the missions, and ask me as many questions as you need. there was something you could drive that same day.

then it sat until december 22, when i came back with "cmon now, make this AAA worthy."

it was called grand theft beaumont. too lame, and too close. then it was 409, after the area code. that was claude's idea and it was just generic. now it's boomont.

## the real one's too big

the plan was a realistic beaumont to drive around in, so the whole city was in there. 55,392 buildings, real streets, real aerial photos on the ground. it was accurate, which means a lot of it was driving past nothing.

then i asked for even more realism, but a smaller city, and make it a parody. that's how you end up with laser scanned roofs and a grocery store named HELL.

so the good parts got cut out at full size and shoved together. downtown, the mall, the interchange, Lamar, Spindletop, the refinery, some of the west end. twelve pieces, with enough made up road in between to hook them to each other.

![two street maps at the same scale. on the left, all of Beaumont with twelve boxes marked in orange. on the right, the same twelve boxes slid together into a much smaller town](/screenshots/boomont/post/map.webp)

both of those are the same scale. the orange is what made it.

the small one has 2,538 buildings. what's inside the windows is made up.

## then everything got renamed

no real business names. the refinery is effoff. walmart is one open register.

more than 150 streets got new names too. phelan is felon. college is college dropout. 11th is 11th hour. elizabeth is lizard breath.

mlk is still mlk. it's also the only road in town with nothing wrong with it.

and pinchback road is pinch-my-ass. the gps loves it. pick a spot anywhere close to on the way and it sends you down pinch-my-ass, and it tells you how much longer that's going to take.

![the rat rod at the corner of pinch-my-ass road and balls street. the gps says it's 1.7 miles longer. it always says that](/screenshots/boomont/post/pinch.webp)

drive past it and it reroutes you back. ignore it three times and it says "fine. we'll do it your way."

## one strip mall on felon

big brutus is the pizza place. on december 19 [a car went through the front of the real one](https://kfdm.com/news/driver-crashes-into-little-caesars-on-phelan). five days later ours had a hole in it too, and you can drive in.

![big brutus with a hole in the front, a red car parked inside it, and a sign out front that says valet parking](/screenshots/boomont/post/brutus.webp)

the sign says "now with a drive thru." another one says "yes, we're open. wide open." there's a car in the hole already, and you can have it. the jokes are about the hole. nobody's hurt in ours.

next door is dr. lockedup. it was a walk in clinic. now it's closed, and the doctor's the one who can't walk out.

![dr. lockedup, a brick clinic with razor wire on the roof, bars on the windows and a sign that says bail denied](/screenshots/boomont/post/lockedup.webp)

there's a guard tower on the roof. the sign by the road says "the doctor is in," behind bars. now serving: time. doctor's hours: all of them.

dudd's liquor is on the other end.

## the roads are bad on purpose

tan concrete, tar lines, patches on patches, potholes. there's one number in the code that makes all of it better or worse.

there are about 250 work zones. barrels, a digger, one guy digging and the rest looking at the hole.

![the rat rod on the interstate next to a closed lane full of orange barrels and diggers](/screenshots/boomont/post/road-work.webp)

the real interchange at I-10 and Eastex has been torn up since november 2024. [TxDOT's estimate](https://www.txdot.gov/projects/projects-studies/beaumont/i10-us69-interchange-projects.html) is winter 2030. so that part's barely a joke.

## some of the missions really happened

it opens as just driving. turn on "cops and missions" in the pause menu and there are eleven jobs, and most of them started as local news.

- **porch gator.** in 2024 [a gator turned up on somebody's doormat](https://12newsnow.com/article/news/local/gator-removed-from-front-porch-of-beaumont-home/502-fccced02-9448-4b97-8a20-62fd8175bb53) near the port.
- **good boy.** in 2016 [a guy stole a police car during a traffic stop](https://www.panews.com/?p=20519). it wasn't even his traffic stop. the k9 was still in it. the dog was fine.
- **under the limit.** a guy took a tv and [ran from the cops below the speed limit](https://12newsnow.com/article/news/crime/police-chase-suspect-with-stolen-tv-from-lumberton-walmart-into-beaumont/502-97917358-b8bc-4a05-9565-84b96f419df8). the whole way.

the one where you play the hoa at basketball is made up.

## monica

put the radio on the 911 scanner and you get monica. she runs dispatch and nothing surprises her.

<audio controls preload="none" src="/audio/boomont/gator.mp3" aria-label="911 call: there's a gator on my porch"></audio>

> there's a gator on my porch.
>
> yes ma'am. is he inside the screen or outside the screen?
>
> he's ON the screen.

<audio controls preload="none" src="/audio/boomont/hell.mp3" aria-label="911 call: unit 7 is out at HELL"></audio>

> i'm out at HELL.
>
> 10-4. unit 7 is in HELL.

those voices are ElevenLabs. there's one bit of real singing on that channel. leave it on long enough and you might catch it.

## the car's mine

the car you start in is my S2000. the real one looks like that. it's built in code off my own photos, down to the orange gauge panel and the kill switch. there's no radio in the dash because there isn't one in mine.

![the view from the driver's seat, with yellow gauges in an orange panel and the engine sticking up past the dash](/screenshots/boomont/post/dash.webp)

my side by side is parked next to it. some dirt bikes went by outside one day while this was getting built, so now the town has those too.

## claude wrote it

as i write this the repo has 313 commits, not counting merges. 311 of them say claude. the other two are me re-recording the radio.

all of those are since the afternoon of december 22. it's now christmas, and there are aliens in it.

that doesn't mean it came out right the first time. some of what had to get fixed:

- where two streets crossed, the corner flickered. both roads were at the same height and the graphics chip couldn't pick one.
- cars leaned into turns like a speedboat.
- you could run on top of the river, and then you dropped dead. then you could swim, for 38 seconds. now you can just swim.
- at night everybody glowed like a ghost.

![before and after at night. on the left the guy's shirt and hair glow white, on the right he's just a guy in the dark](/screenshots/boomont/post/glow.webp)

there's too much in there to test by hand every time something changes, so the game gets tested by robots. one plays all eleven missions start to finish. one leaves a car parked in the road in 14 spots and sends traffic at it. one hits a curb with five different cars at every speed and angle to see if a curb ever acts like a wall.

## go drive it

it works on a phone, a keyboard or a controller. there's a "play with a friend" link in the pause menu, up to 8 people in the same town, and your cars can hit each other. you can also get out and ride the dog.

[the code's on github](https://github.com/ry4nolson/boomont). if you've got a better name for a street, open an issue.

it's a parody. it isn't connected to the city of Beaumont or any business in it.

*map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), Overture Maps, Microsoft (ODbL). aerial photos USDA NAIP and TxGIO. laser scans USGS and TxGIO.*
