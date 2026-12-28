# Git Durbar

**Type any GitHub username and walk through their projects as a 3D Durbar Square, where every repository is a Nepali pagoda temple below the real Himalaya.**

### [Build your own square](https://anuzyadav.github.io/git-durbar/)

[![A flight over a temple square at dusk. It visits a golden pagoda, then night falls.](docs/preview.webp)](https://anuzyadav.github.io/git-durbar/)

*The recording uses sample projects, to show every kind of temple.*

## How to read a square

| You see | It means |
| --- | --- |
| More roofs, up to five | More code in the repository |
| More steps | More stars |
| A golden roof | 1,000 stars or more |
| Burning butter lamps | Recent work. More lamps, more recent |
| Dark windows | No work for two years |
| The cloth over the door | The main language, in GitHub's colour |
| The portrait on the pillar | The owner of the square |

Select a temple to visit it. Drag to look around. You can change the time of day, save a postcard, or share a link such as `?u=torvalds`.

## How it works

- **The buildings are made by code.** There are no 3D model files for them. `src/mason.js` builds walls, carved windows, struts and curved roofs from coloured quads.
- **The mountains are real.** They come from a photograph of the Dhaulagiri range, seen from Poon Hill in Nepal. The sky was cut out so that it can change with the time of day. A relief map then pulls each ridge to its own distance, so near ridges slide past far ones as you move. The relief is an artistic estimate, not survey data.
- **It stays light.** All the buildings are merged into two meshes, one for solid parts and one for glowing windows. Shadows are drawn once and not on every frame.
- **The town plans itself.** `src/plan.js` puts the best known projects near the middle and walks outwards along a spiral until each temple has room.
- **The data is live.** It comes straight from GitHub's public API. There is no server and no login. GitHub allows 60 requests an hour from one address, and a square needs two, so results are kept for ten minutes.
- **It is safe by default.** A content security policy only allows connections to GitHub, and names and descriptions are always written as plain text.

## Limits

- Up to 48 temples are built, from the 100 repositories that were worked on most recently. Forks are left out.
- GitHub can take a while to work out the size of a new repository, so new temples may start with one roof.
- It needs a browser with WebGL 2.

## Run it yourself

There is nothing to install or build.

```sh
git clone https://github.com/anuzyadav/git-durbar.git
cd git-durbar
npm start        # serves http://localhost:8000 (uses Python 3)
npm test         # town planning tests (Node 20 or newer)
```

## Credits

**Developed by [Anuz Yadav](https://github.com/anuzyadav)**, on Instagram at [@anuzz_yadu](https://www.instagram.com/anuzz_yadu/).

The mountains are adapted from [Poon Hill Panorama](https://commons.wikimedia.org/wiki/File:Poon_Hill_Panorama.jpg) by [Stefan](https://www.flickr.com/people/27647890@N03), used under [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). It was resized, its sky was removed, and its colours change with the time of day. The photograph is not covered by the MIT License.

The code is under the [MIT License](LICENSE). It uses [three.js](https://threejs.org) (MIT) and the fonts Rozha One and Hind (SIL Open Font License). Their licenses are in `vendor/` and `fonts/`.
