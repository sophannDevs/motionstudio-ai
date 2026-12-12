# MotionStudio AI

Local-first desktop studio for AI-assisted 2D animated videos (Electron · React · TypeScript · Tailwind · Lucide).

The production app is in [`app/`](app/). M0, the production foundation, is implemented: the desktop shell, Home and secure IPC. It is awaiting the owner's approval; see [`docs/M0_PRODUCTION_FOUNDATION_REPORT.md`](docs/M0_PRODUCTION_FOUNDATION_REPORT.md). Project creation and editing come in later milestones. The approved design is in [`design/`](design/README.md); start with [`design/docs/DESIGN_HANDOFF.md`](design/docs/DESIGN_HANDOFF.md).

Run the app (macOS; needs Node 24 and pnpm 12):

```
cd app
pnpm install        # also downloads the Electron 45.7.0 binary
pnpm dev            # development, with hot reload
pnpm check          # type check, import rules, unit and component tests
pnpm build && pnpm test:e2e   # production build, then launch tests on the real Electron app
```

| Folder | Contents |
|---|---|
| `app/` | The production Electron app (DEC-037): `src/main`, `src/preload`, `src/renderer`, `src/shared` |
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
