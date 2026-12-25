# Nice Try

A tiny tic-tac-toe prank game for the browser. The House moves first and uses minimax with alpha-beta pruning, so it never allows a player win; a draw is still possible with perfect play.
When a round ends, a full-screen result card delivers the House's verdict and a needling rematch button.

## Play

Open `index.html` in a modern browser or serve the folder:

```shell
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Publish on GitHub Pages

In the repository, open **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/(root)`, then save. All asset paths are relative, so it works from a project Pages URL.

## Test

Requires Node.js (no dependency installation):

```shell
node --test
```

The test explores every possible human response after the House's opening move and asserts that none can win.

## Privacy

There is no backend, account, API key, external library, or network request. Scores are stored only in this browser's `localStorage`; reset them in-game or clear the site's browser data.
