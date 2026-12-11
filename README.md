# MotionStudio AI

Local-first desktop studio for AI-assisted 2D animated videos (Electron · React · TypeScript · Tailwind · Lucide).

The app has not been started yet. The approved design and everything needed to build it are in [`design/`](design/README.md); start with [`design/docs/DESIGN_HANDOFF.md`](design/docs/DESIGN_HANDOFF.md).

| Folder | Contents |
|---|---|
| `design/` | v2 design handoff: approved prototype (do not edit), docs, audit, screenshots, tokens, icons, demo data, tools |

View the prototype locally:

```
node design/tools/preview/serve.js
```

Then open http://127.0.0.1:4173/.

Check that the design package is intact:

```
python design/tools/verify/verify_package.py --no-write
```
