# PNG Color Manipulation Tool

A lightweight browser-based PNG editor for quick cleanup, recoloring, and transparent pixel removal. It is designed for logo touch-ups, sprite cleanup, and image polishing without leaving the browser.

![PNG Color Manipulation Tool demo](.DOCS/demo_image.png)

## Overview

This project is built with React, TypeScript, and Vite. It lets you:

- Upload a PNG image
- Pick colors directly from the canvas
- Paint with a configurable brush
- Erase pixels by making them transparent
- Remove or replace specific colors using tolerance-based matching
- Zoom, pan, and fit the image to the viewport
- Undo/redo changes and restore the original upload
- Download the edited image as a PNG

## Features

### Core editing tools
- Pick tool: sample a pixel color from the canvas
- Paint tool: draw with a custom brush size, opacity, and color
- Erase tool: delete pixels by setting alpha to transparent
- Pan tool: move around large images while zoomed in

### Color replacement tools
- Select a source color from the image
- Adjust tolerance to match nearby shades
- Replace matching pixels with a chosen replacement color
- Remove matched pixels by making them transparent

### Workflow and convenience
- Keyboard shortcuts for common actions
- History stack with undo/redo
- Reset back to the original uploaded image
- Accurate coordinate readout during editing
- Download output as PNG for export

## Tech stack

- React 19
- TypeScript
- Vite
- Tailwind CSS
- Canvas 2D API for image editing

## Project structure

```text
pnglab/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── .DOCS/
│   └── demo_image.png
├── src/
│   ├── App.tsx
│   ├── index.css
│   ├── main.tsx
│   ├── components/
│   │   ├── Controls.tsx
│   │   └── icons.tsx
│   ├── hooks/
│   │   └── useHistory.ts
│   └── utils/
│       ├── cn.ts
│       └── color.ts
└── README.MD
```

## Getting started

### 1) Install dependencies

```bash
npm install
```

### 2) Run the app locally

```bash
npm run dev
```

Then open the local Vite URL shown in the terminal, typically:

```text
http://localhost:5173
```

### 3) Build for production

```bash
npm run build
```

### 4) Preview a production build

```bash
npm run preview
```

## Usage

1. Upload a PNG file.
2. Select the desired tool from the left panel.
3. Use the brush to paint or erase pixels.
4. Use the pick tool to sample colors and rebuild transparent or recolored areas.
5. Use the color replacement panel to remove or swap matching colors.
6. Zoom and pan while editing to work precisely.
7. Click Download PNG to export the result.

## Keyboard shortcuts

- B: Paint tool
- E: Erase tool
- I: Pick tool
- H: Pan tool
- Ctrl/Cmd + Z: Undo
- Ctrl/Cmd + Y: Redo
- Mouse wheel: Zoom
- Space + drag: Pan
- 0: Fit to screen
- 1: 100% zoom
- [ / ]: Decrease / increase brush size
- + / -: Zoom in / out

## Notes

- The tool is optimized for PNG images and preserves transparency throughout the editing flow.
- The app is intentionally lightweight and browser-based, so it is best suited for quick graphic cleanup rather than full-featured raster editing.
- The project uses a single-file Vite build setup via `vite-plugin-singlefile` in the Vite configuration.

## License

MIT License. See [LICENSE](LICENSE) for details.
