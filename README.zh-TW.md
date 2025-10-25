# Interactive Dollhouse

[English](./README.md) · **繁體中文**

> **賽博龐克一房公寓**：可環視、換裝、搬家具，還有會在地板巡邏的霓虹電子貓

<p align="center">
  <img src="./docs/preview.png" alt="賽博公寓畫面，含房間編輯面板與電子貓" width="860" />
</p>

<p align="center">
  <a href="https://github.com/ReiKama414/interactive-dollhouse">Star</a>
  ·
  <a href="https://reikama414.vercel.app/">個人網站</a>
  ·
  <a href="#快速開始">快速開始</a>
  ·
  <a href="#license">授權</a>
</p>

---

## 為什麼做

把霓虹夜裡的小套房做成可玩的娃娃屋：搬家具、換牆地板色票、調亮度，看電子貓在地板巡邏、跳上床、被點一下還會理你

## 亮點

- **房間編輯** — 牆、地板、強調色，日夜切換，霓虹與亮度
- **家具庫** — 書桌、床、科技、裝飾、廚房，可放置、旋轉、縮放、複製
- **電子貓** — 自動遊走、坐下、睡覺、跳躍、跟隨鏡頭，以及繞障的走路測試
- **環視相機** — 拖曳環視、滾輪縮放、Shift 平移，以及書桌／床／廚房／浴室預設視角

## 技術棧

| 層級 | 選用 |
| --- | --- |
| UI | React · Vite |
| 場景 | three.js · GLTF 貓咪模型 |
| 字型 | Space Grotesk · JetBrains Mono |

## 快速開始

```bash
npm install
npm run dev
```

開啟 Vite 印出的本機網址（預設 [127.0.0.1:5173](http://127.0.0.1:5173/)）

| 指令 | 用途 |
| --- | --- |
| `npm run dev` | 開發伺服器 |
| `npm run build` | 正式建置到 `dist/` |
| `npm run preview` | 預覽建置結果 |

## 操作

| 輸入 | 動作 |
| --- | --- |
| 拖空白處 | 環視 |
| 滾輪 | 縮放 |
| Shift 拖曳 | 平移 |
| 點物件 | 選取 |
| 拖物件 | 放置 |
| CAT 面板 | 電子貓指令 |

## 專案結構

```
interactive-dollhouse/
├── public/
│   ├── assets/           # cat_idle / walk / sleep GLB
│   ├── favicon.ico
│   └── favicon.png
├── src/
│   ├── engine/           # ApartmentEngine（場景、家具、貓）
│   ├── App.jsx
│   └── main.jsx
├── docs/                 # README 預覽圖
├── LICENSE
├── README.md
└── README.zh-TW.md
```

## 連結

| | |
| --- | --- |
| 倉庫 | [interactive-dollhouse](https://github.com/ReiKama414/interactive-dollhouse) |
| 作者 | [ReiKama414](https://github.com/ReiKama414) |
| 作品集 | [個人網站](https://reikama414.vercel.app/) |
| 授權全文 | [LICENSE](./LICENSE) |

---

## License

MIT License，見 [LICENSE](./LICENSE)

- [GitHub](https://github.com/ReiKama414/interactive-dollhouse)
- [個人網站](https://reikama414.vercel.app/)

---

<sub>Interactive Dollhouse · ReiKama414 · MIT</sub>
