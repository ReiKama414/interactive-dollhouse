# Interactive Dollhouse

**English** · [繁體中文](./README.zh-TW.md)

> A **cyberpunk 1R apartment** you can orbit, restyle, and rearrange — with a neon cyber cat that walks the floor

<p align="center">
  <img src="./docs/preview.png" alt="Cyberpunk apartment with room editor panels and cyber cat" width="860" />
</p>

<p align="center">
  <a href="https://github.com/ReiKama414/interactive-dollhouse">Star</a>
  ·
  <a href="https://reikama414.vercel.app/">Portfolio</a>
  ·
  <a href="#quick-start">Quick start</a>
  ·
  <a href="#license">License</a>
</p>

---

## Why

A dollhouse for a neon night: move furniture, swap wall and floor palettes, dim the room, and watch a small cyber cat patrol the floor, jump onto the bed, and answer a poke

## Highlights

- **Room editor** — wall, floor, and accent swatches, day / night, neon and brightness
- **Furniture library** — desks, beds, tech, decor, and kitchen pieces you can place, rotate, scale, and duplicate
- **Cyber cat** — auto roam, sit, sleep, jump, follow the camera, and a walk test around blockers
- **Orbit camera** — drag to orbit, scroll to zoom, shift-drag to pan, plus desk / bed / kitchen / bath presets

## Tech stack

| Layer | Choice |
| --- | --- |
| UI | React · Vite |
| Scene | three.js · GLTF cat models |
| Styling | Inline UI · Space Grotesk · JetBrains Mono |

## Quick start

```bash
npm install
npm run dev
```

Open the local URL Vite prints (default [127.0.0.1:5173](http://127.0.0.1:5173/))

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Serve the build |

## Controls

| Input | Action |
| --- | --- |
| Drag empty space | Orbit |
| Scroll | Zoom |
| Shift-drag | Pan |
| Click object | Select |
| Drag object | Place |
| CAT panel | Cyber cat commands |

## Project structure

```
interactive-dollhouse/
├── public/
│   ├── assets/           # cat_idle / walk / sleep GLBs
│   ├── favicon.ico
│   └── favicon.png
├── src/
│   ├── engine/           # ApartmentEngine (scene, furniture, cat)
│   ├── App.jsx
│   └── main.jsx
├── docs/                 # README preview image
├── LICENSE
├── README.md
└── README.zh-TW.md
```

## Links

| | |
| --- | --- |
| Repository | [interactive-dollhouse](https://github.com/ReiKama414/interactive-dollhouse) |
| Author | [ReiKama414](https://github.com/ReiKama414) |
| Portfolio | [Personal site](https://reikama414.vercel.app/) |
| Full license text | [LICENSE](./LICENSE) |

---

## License

MIT License. See [LICENSE](./LICENSE)

- [GitHub](https://github.com/ReiKama414/interactive-dollhouse)
- [Portfolio](https://reikama414.vercel.app/)

---

<sub>Interactive Dollhouse · ReiKama414 · MIT</sub>
