# Echo Shift

A small, local-first time-loop puzzle game made with plain HTML, CSS, and JavaScript. No build step, backend, account, API key, or external game engine is needed.

## Play locally

Open `index.html` in a modern browser, or serve this folder:

```shell
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Publish on GitHub Pages

Push these files to a GitHub repository. In **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, and save. The game uses relative asset paths and works at a GitHub Pages project URL.

## Controls

- **Move:** WASD or arrow keys; on mobile, use the directional controls.
- **Wait:** Space or the center dot.
- **Rewind and create an echo:** R or the mint button.
- **Undo:** Z or the undo button.
- **Restart the chamber:** button in the side panel.

Each echo replays a recorded path and stays on its last tile. Keep echoes on switches to hold their matching doors open while your current loop moves elsewhere. Up to three echoes can be created per chamber.

## Privacy

The game makes no network requests and uses no third-party libraries. Best scores, unlocked chambers, and the optional sound setting are stored in this browser's `localStorage`. Clearing site data clears that progress.
