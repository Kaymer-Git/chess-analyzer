# The 3D models and textures

Everything in `src/chess_analyzer/presentation/web/static/assets` is made by the scripts in
`tools/miniatures`. The app only needs the finished files, so none of this has to be
installed to play or to change the app.

| Folder | What is in it |
|--------|---------------|
| `armies/<id>.glb` | The six pieces of an army, each in a fine and a coarse version, with bones |
| `scenery/<id>.glb` | Trees, rocks, ruins, tents and so on for a battlefield |
| `surfaces-*.webp` | Twelve materials for all of the above: cloth, leather, steel, mail, wood, stone … |
| `ground/*.webp` | Scanned stone, wood, grass, soil and sand for board and land |
| `sky/*.hdr` | Light from all around, for shadows' colour and reflections |

## How a miniature is made

1. `body.py` takes the MakeHuman body and poses it with its own skeleton.
2. `figure.py` lays clothes and armour around that body: tunics, mail, plates, capes. They are
   made from the body's own shape, so they fit it. `equipment.py` has weapons, shields and
   headgear, `horse.py` the horse and its tack, `castles.py` the fortresses, stone by stone.
3. `armies.py` puts them together, one function per piece. This is the file to change for
   another costume or pose.
4. `build.py` brings the number of triangles down where it shows least, and bakes into every
   vertex how much sky it sees and whether it lies on an edge (paint wears off) or in a
   crease (dirt gathers).
5. `export.py` writes one compressed file per army.

What is **scanned** from the real world: the metals, wood, rock and soil on the miniatures, and all
materials of the board and the land. What is **computed** in `textures.py`, because no free scans
were at hand: cloth, leather, mail, paint and hair. The body, the horse and the classic
chess pieces come from other artists' work, listed below. Everything else is modelled in code.

## Making them again

```bash
python -m venv models && models/bin/pip install bpy numpy scipy pillow opencv-python-headless
```

```bash
npm install gltfpack
```

```bash
cd tools/miniatures && ../../models/bin/python sources.py
```

`sources.py` downloads the material below into `tools/miniatures/sources`, about 1 GB. Set
`MINIATURE_SOURCES` to keep it elsewhere. After that, in the same folder:

| Command | Makes | Time |
|---------|-------|------|
| `python textures.py [surfaces] [ground] [skies]` | Textures and skies | under a minute |
| `python export.py rome [PNBRQK]` | An army; with letters, only those pieces, for a quick look | 1 to 2 minutes |
| `python scenery.py rome` | A battlefield's scenery | under a minute |

## The files' own rules

- One unit is the width of a square. Models stand on y = 0 and face +z.
- A piece is a mesh called `P` and a coarser one called `P_far`, both on bones `P_base`,
  `P_spine`, `P_armR` and so on. `extras` has its `height`, and `tip`, the height of what it holds.
- The vertex colour isn't a colour. It holds the material, the paint, the sky seen and the wear.
  Materials are numbered in `mesh.py`, and `js/battlefield/renderers/three/surfaces.js` lists
  them in the same order. Paints are numbered there too, and named in
  `js/battlefield/armies/miniatures.js`, which gives them their colours for each side.

`tests/js/models.test.mjs` checks all this. A model made by hand, in Blender or by an artist,
works too if it follows these rules.

## Sources and licences

| What | By | Licence |
|------|----|---------|
| Human body, its variations and skeleton | [MakeHuman](https://github.com/makehumancommunity/mpfb2) | CC0 1.0 |
| Horse | Mirada, for ROME / 3 Dreams of Black, adapted by [yumin0117](https://github.com/yumin0117/basic-horse) | Apache 2.0 |
| Classic chess pieces | ["A Beautiful Game"](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ABeautifulGame) by Moeen Sayed and Mujtaba Sayed, © ASWF MaterialX project | CC BY 4.0 |
| Scanned materials | [ambientCG](https://ambientcg.com) | CC0 1.0 |
| Skies | [Poly Haven](https://polyhaven.com) | CC0 1.0 |

`assets/NOTICE.md` goes with the files and says what was changed. Keep it with them: the horse and the
classic pieces require it.
