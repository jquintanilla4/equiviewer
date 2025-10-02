# Equirectangular Snapshot Viewer

Simple Vite-powered web viewer for equirectangular (360°) images that lets you look around in a rectilinear 16:9 viewport and export the current view as a PNG snapshot.

## Features
- 16:9 WebGL viewer with orbit controls that mimics a rectilinear camera.
- Drag to look around, scroll to change field of view (standard orbit controls behaviour).
- Load any local equirectangular image (`*.jpg`, `*.png`, …) without uploading it anywhere.
- Capture the current view as a PNG file via the **Save Snapshot** button.

## Getting started

### Prerequisites
- Node.js 18 or newer

### Install dependencies
```bash
npm install
```

### Run the dev server
```bash
npm run dev
```

Open the printed local URL (defaults to `http://localhost:5173/`), load an equirectangular panorama, explore it, then hit **Save Snapshot** when ready. Snapshots are downloaded to your default downloads folder using a timestamped file name (e.g. `snapshot-20240101T235959.png`).

### Build for production
```bash
npm run build
```

To preview the production build locally:
```bash
npm run preview
```
