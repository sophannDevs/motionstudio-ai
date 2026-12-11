# Session scripts (archived as used)

Throw-away test scripts the implementers wrote while fixing v1 → v2 (state tests, static renderers, flow walkthroughs). They are kept as **evidence of how fixes were checked**, not as maintained tools.

- They were run from the original working folder and expect its layout (for example `ms/project/<Screen>.dc.html` and the harness next to them). Several hard-code those relative or absolute paths; adjust before running.
- By file name: `mytest/` and `t_setds/` test Settings and DesignSystem (`func_settings.js`, `func_ds.js`); `sbtest/` holds Storyboard and Library tests (`sb.js`, `lib.js`); `xm-tools/` holds a renderer and a semantic check; `mt/t.js` and `tst/logic.js` take the screen file as their first argument.
- The maintained tools are `../harness.js`, `../check.py`, `../verify_package.py` and `../../preview/`.
