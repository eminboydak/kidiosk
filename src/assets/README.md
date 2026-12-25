# Audio assets

CC0 (public domain) recordings from [BigSoundBank](https://bigsoundbank.com),
no attribution required — listed here for provenance:

- `engine.mp3` — "Motor car #1": <https://bigsoundbank.com/motor-car-1-s0290.html>
- `horn.mp3` — "Car horn": <https://bigsoundbank.com/car-horn-4-s0260.html>
- `animals/dog.mp3` — "Barking dog" (s2955)
- `animals/cat.mp3` — "Little meow of a cat" (s1472)
- `animals/cow.mp3` — "Cow moos" (s2382)
- `animals/sheep.mp3` — "Sheep" (s2343)
- `animals/goat.mp3` — "Bleating goat" (s0279)
- `animals/pig.mp3` — "Grumpy pig" (s1658)
- `animals/duck.mp3` — "Ducks" (s0276)
- `animals/frog.mp3` — "One frog" (s0819)
- `animals/rooster.mp3` — "Cock song" (s0440)
- `animals/horse.mp3` — "Horse neighing" (s0863)
- `animals/elephant.mp3` — "Elephant voice - trumpeting" (Wikimedia Commons, CC0)

Everything else in the app is generated (WebAudio synth); these samples are an
optional layer with synth fallbacks in `engine/audio.js`. The animal clips are
loudness-normalised (I=-15 LUFS) and sliced at playback time to the vocal part
(offsets in `ANIMAL_SOUNDS`). Every animal used in any game has a real sound.
