# PaneView

A lightweight cross-platform desktop app for browsing, previewing, and comparing image/video files side by side.

PaneView is built for media review workflows: pick a folder, browse assets from a tree sidebar, open multiple images or videos in the same window, and compare them in split or grid layouts.

> Status: MVP / early development.

## Features

- Folder-based media browsing with a native directory picker.
- Explorer-style sidebar with tree expansion, search, media filters, favorites, and recent folders.
- Multi-pane workspace with single, split, quad, and tab layouts.
- Image preview with fit/original size, zoom, pan, and rotate.
- Video preview with native playback controls, loop, mute, and playback speed.
- First-pane sync mode for image comparison:
  - available when the first pane and another visible pane contain images with the same pixel size;
  - syncs zoom, position, rotation, and drag movement from the first pane;
  - locks interaction on secondary panes while sync is enabled.
- Read-only MVP behavior: no delete, move, copy, or rename operations.

## Tech Stack

- [Tauri 2](https://tauri.app/) for the desktop shell and native filesystem/dialog integration.
- [React](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) for the UI.
- [Vite](https://vitejs.dev/) for frontend development and builds.
- [Lucide React](https://lucide.dev/) for icons.

## Getting Started

### Prerequisites

- Node.js
- Rust
- Platform-specific Tauri prerequisites for macOS or Windows

See the official Tauri setup guide if this is your first Tauri project:

https://tauri.app/start/prerequisites/

### Install

```bash
npm install
```

### Run in Development

```bash
npm run tauri dev
```

This starts the Vite dev server and launches the Tauri desktop app.

### Build Frontend

```bash
npm run build
```

## Current Scope

This project intentionally focuses on media browsing and review, not full file management.

Included in the MVP:

- Open a root folder.
- Browse supported image/video files.
- Preview multiple files in one window.
- Compare same-size images with first-pane synchronized viewing.
- Persist recent folders, favorites, and workspace state.

Not included yet:

- Delete, move, copy, or rename files.
- Full release packaging.
- Custom app icon and installer assets.
- Professional video transcoding or codec fallback.

## Supported Media Types

Image extensions currently recognized by the backend:

`avif`, `bmp`, `gif`, `heic`, `jpeg`, `jpg`, `png`, `tif`, `tiff`, `webp`

Video extensions currently recognized by the backend:

`avi`, `m4v`, `mkv`, `mov`, `mp4`, `mpeg`, `mpg`, `webm`

Actual preview support depends on the platform WebView and installed media codecs.

## Project Structure

```text
src/                 React frontend
src-tauri/           Tauri/Rust backend
src-tauri/src/lib.rs Native commands for folder selection, directory listing, metadata, favorites, and recents
```

## Roadmap

- Add production bundle configuration and real app icons.
- Add keyboard shortcuts for common viewer actions.
- Improve thumbnail generation and large-directory performance.
- Add optional metadata side panel.
- Add automated UI tests for pane layouts and sync mode.

## License

No license has been selected yet.
