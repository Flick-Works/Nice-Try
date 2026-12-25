# Nice Try

A tiny tic-tac-toe ragebait game for the browser. Choose to play as X or O and choose who opens. When the House starts, it takes the center; whenever it plays, it uses minimax with alpha-beta pruning. It plays the whole game normally, then only if the final full board would be a draw, it dramatically “reviews” one player mark into the House's mark to finish a winning line. The House always wins.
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

The tests exhaustively explore human responses, verify that no player win is possible, and confirm every reachable draw can be overruled into a House win.

## Credits

Made by **Flick** · [GitHub](https://github.com/Flick-Works/Echo-Shift)

## License

This project is licensed under the [MIT License](LICENSE).

## Privacy

There is no backend, account, API key, external library, or network request. The loss screen uses an original in-repo SVG illustration and a synthesized Web Audio sting; no third-party media is fetched. Scores are stored only in this browser's `localStorage`; reset them in-game or clear the site's browser data.
