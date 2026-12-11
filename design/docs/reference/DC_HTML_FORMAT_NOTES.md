# Reading the `.dc.html` source files

The prototype's 16 files in `prototype/project/` use the Claude Design canvas format. This note explains enough of it to read the code and port it to React. It is written from how these files use the format; it is not the canvas's official reference (which belongs to the canvas and is not redistributed).

## File anatomy

```html
<!doctype html>
<html lang="en"><head>
  <meta charset="utf-8">
  <title>MotionStudio AI · Preview</title>
  <script src="./support.js"></script>          <!-- canvas runtime: NOT in this package -->
</head><body>
<x-dc>                                          <!-- the component's template -->
  <helmet>                                      <!-- goes into <head>: font links, <style> with screen classes -->
    <link href="https://fonts.googleapis.com/css2?family=Inter…" rel="stylesheet">
    <style>.btn{height:28px;…} .i{width:15px;…}</style>
  </helmet>
  <div tabindex="-1" onKeyDown="{{onKey}}" style="height:100vh;display:flex;…">
    <h1>{{title}}</h1>
    <sc-if value="{{showPanel}}" hint-placeholder-val="{{ true }}"> … </sc-if>
    <sc-for list="{{rows}}" as="r" hint-placeholder-count="5">
      <button onClick="{{r.pick}}" aria-pressed="{{r.on}}">{{r.label}}</button>
    </sc-for>
    <dc-import name="WorkflowBar" step="7" hint-size="100%,40px"></dc-import>
    <a href="Export.dc.html">Export…</a>
  </div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"step":{"editor":"int","default":1,"min":1,"max":9},"$preview":{"width":1440,"height":40}}'>
  const ROWS = [ … ];                            // demo data and helpers (top level)
  class Component extends DCLogic {
    constructor(p){ super(p); this.state = { … }; }
    componentDidMount(){ … }                     // timers, focus
    renderVals(){                                // everything the template uses
      const s = this.state;
      return { title: 'Editor', rows: ROWS.map(r => ({ label: r.n, on: s.sel === r.id, pick: () => this.setState({ sel: r.id }) })), onKey: e => … };
    }
  }
</script>
</body></html>
```

## Rules that shape the code

| Rule | Consequence you will see in the source |
|---|---|
| Holes `{{ a.b }}` are **dotted lookups only** (no expressions, calls or operators); literals `{{ true }}`, `{{ false }}`, numbers and quoted strings are allowed | `renderVals()` pre-computes every string, colour, boolean and style fragment; per-item handlers live on the item objects (`r.pick`). |
| `<sc-if value>` and `<sc-for list as>` are the only control flow; `hint-*` attributes are design-time placeholders | Lists are arrays of view-model objects; empty states are separate `sc-if` blocks. |
| No `sc-*` inside `<svg>`, `<select>` or `<table>` | Tables are `div` grids with `role="table"/"row"/"cell"`; SVG attributes are computed in `renderVals()`. |
| Events: `onClick`, `onInput`, `onChange`, `onKeyDown`, `onMouseDown`, … bound to returned functions; `ref="{{setEl}}"` gives the DOM element | Handlers read `this.state` and call `setState`. Refs are used for focus management and measuring. |
| No global key listeners | Each screen's root is `<div tabindex="-1" onKeyDown>`; shortcuts skip events from inputs. Window listeners appear only during drags. |
| Each artboard is isolated: no shared state, no URL parameters, separate local storage use | Demo data is duplicated per screen; cross-screen links are plain `<a href="Other.dc.html">`; see PROTOTYPE_LIMITATIONS §2. |
| `<dc-import name="X" prop="…">` embeds another artboard as a component; kebab-case attributes become camelCase props | Only `WorkflowBar` is imported (`step`, `show-next` → `showNext`). |
| `data-props` declares the component's props (editor type, default, limits) and `$preview` (the board size) | `WorkflowBar`: `step` (int 1–9, default 1), `showNext` (boolean, default true); product screens declare only `$preview` 1440×900. |

## Porting to React (suggested mapping)

| `.dc.html` | React / TypeScript |
|---|---|
| `class Component extends DCLogic` with `this.state` / `setState` | Function component with `useState` / `useReducer`, or a store slice (REQ-01) for project data |
| `renderVals()` view-model | Selectors / `useMemo` building props for presentational components |
| `<sc-if>` / `<sc-for>` | `{cond && …}` / `.map()` with stable `key`s |
| `onKeyDown` on the root | Shortcut registry hook scoped to the screen (REQ-04) |
| `<a href="X.dc.html">` | Router `<Link to="/x/...">` with parameters (REQ-05) |
| `<helmet><style>` classes (`.btn`, `.ib`, `.inp`, `.chip`, `.tab`, `.card`, `.menu`, `.sim`, `.i`) | Tailwind components from tokens (`assets/tokens/`), see COMPONENT_INVENTORY |
| Top-level constants (`SCENES`, `SUBS`, `CAST0`, `M0`, …) | Fixture data loaded into the store (MOCK_DATA_SPEC §4) |
| `setTimeout` / `setInterval` progress | Task service events (REQ-01, REQ-08, REQ-11) |
| `localStorage` prefs (`motionstudio.*`) | Preferences store in the app data folder (REQ-10) |

## Tools in this package that understand the format

- `tools/verify/harness.js` — runs a screen's component in Node with browser stand-ins, walks the template and fires handlers (errors and unbound holes).
- `tools/verify/check.py` — structural checks (canvas index vs files, runtime tag, links, forbidden `sc-*` placement, tag balance).
- `tools/preview/dc-lite.js` — unofficial minimal runtime to view and click through the screens locally.
- `tools/extract/extract.js` — pulls data constants, icons and tokens out of the source.
