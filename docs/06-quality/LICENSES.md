# Licences

The licence obligations (LIC-xx) that come with the planned components, fonts, codecs and models, and the legal questions still open. Versions and approval status are in [DEPENDENCIES.md](../05-development/DEPENDENCIES.md); the research and its sources are in [TECH_STACK.md](../03-architecture/TECH_STACK.md). **This document is not legal advice.** Where it says "legal review", a qualified person must decide before release.

- **Status:** PROPOSED. Written in Phase 5, Stage H. Nothing has been shipped.
- **Responsible role:** Technical Researcher · **Approver:** project owner · **Date:** 2026-12-11
- **Readers:** the owner, who decides the distribution model and commissions legal review; whoever prepares a release.
- **Related:** [DEPENDENCIES.md](../05-development/DEPENDENCIES.md) · [TECH_STACK.md](../03-architecture/TECH_STACK.md) §2, §6 to §8, §12 · [RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md) §3 · [MODEL_MANAGEMENT.md](../04-engines/MODEL_MANAGEMENT.md) · PRD NFR-13

## 1. Rules

- **Nothing non-commercial ships** (NFR-13). The excluded models, voices and encoders, with reasons, are in [TECH_STACK.md](../03-architecture/TECH_STACK.md) §12.
- **Code and model weights are checked separately.** A permissive code licence says nothing about the weights it loads (CODING_STANDARDS §13).
- **Every licence is re-read at its source** before the item is approved; TECH_STACK's research was done through a summarising fetch tool (TECH_STACK §1).
- **Status words:** VERIFIED (read at the source), NV (not verified), and **Legal review** (a question for a qualified person).

## 2. The project's own licence

| ID | Item | Facts | Status |
|---|---|---|---|
| LIC-01 | MotionStudio AI's own licence | The repository is public (B-04), but it contains no licence file, and the README names no licence (checked 2026-12-11). Without a licence, others are not granted rights to reuse the code. The choice depends on the distribution model: free, paid or open source (PQ-03) | Owner decision (PQ-03) |

## 3. Obligations by component

| ID | Components | Obligation | Status |
|---|---|---|---|
| LIC-02 | Permissive npm packages: Electron, React, Vite, electron-vite, electron-builder, Tailwind CSS, Zustand, Immer, zod, React Router, PixiJS, Vitest (MIT); lucide-react (ISC); TypeScript, Playwright (Apache-2.0) | Keep each package's copyright and licence notice in the third-party notices; for Apache-2.0 packages, also any NOTICE file. Only packages that ship in the app need notices; build and test tools do not ship. Electron embeds Chromium and Node.js, whose own third-party licences may form the largest notice set; what the Electron package ships for this is NV and checked in TE-08 | Licences as recorded in TECH_STACK §2; re-read on approval |
| LIC-03 | Fonts: Inter, Noto Sans Khmer, Noto Sans KR (SIL OFL 1.1) | Ship the copyright and licence text with the fonts. A font may be bundled with commercial software but not sold on its own. **Subsetting counts as modifying** and must be recorded here if done (DESIGN_SYSTEM). Inter and Noto Sans Khmer VERIFIED; the Noto Sans KR licence page was not read (NV) | NV for Noto Sans KR |
| LIC-04 | FFmpeg, LGPL shared build | Dynamic linking; ship the exact source and the configure line; notices in the About box and the EULA; no reverse-engineering ban in the EULA (FFmpeg's legal page, as recorded in TECH_STACK §7). No GPL or non-free parts: no libx264, libx265 or libfdk_aac. BtbN's "lgpl" build is configured with `--enable-version3`, so it is **LGPL v3**, and it compiles in OpenH264 | Legal review of the v3 obligations (PQ-16) |
| LIC-05 | Codec patents: H.264, AAC, HEVC | H.264 pool: the first 100,000 units a year free, then USD 0.20 per unit. AAC pool: fees on encoders and decoders, no free tier stated. HEVC: two pools; not in the MVP. OpenH264's Cisco patent licence covers only Cisco's own separately downloaded binary, so it is unusable in the app until reviewed (TECH_STACK §7; MR-12) | Legal review before release (PQ-16) |
| LIC-06 | Python runtime (PSF-2.0) and the sidecar packager | Keep the PSF licence with the runtime. Packager options: PyInstaller (GPL-2.0-or-later, with an exception that allows distributing built programs), python-build-standalone (MPL-2.0), uv (MIT or Apache-2.0) (TECH_STACK §6.1) | Chosen in TE-06; re-read on approval |
| LIC-07 | Piper (GPL-3.0-or-later, embeds espeak-ng) | Piper runs as a separate program with its source offer and notices. **Whether a separate process keeps the app outside the GPL is a legal question.** Piper grants no licence for voices; each voice is checked on its own | Legal review before shipping Piper (PQ-18); evaluation only until then |
| LIC-08 | Ollama, llama.cpp, ONNX Runtime, FastAPI, Rhubarb Lip Sync (MIT) | Keep their notices. Rhubarb ships with bundled third-party notices, which go into the app's notices too | Re-read on approval |

## 4. Model weights

Each model in the catalogue carries its licence and a link, shown on its entry (MODEL-02 criterion 1; [MODEL_MANAGEMENT.md](../04-engines/MODEL_MANAGEMENT.md) §2). A model whose licence is not verified is not added to the catalogue.

| ID | Model | Licence (TECH_STACK) | Open point | Status |
|---|---|---|---|---|
| LIC-09 | Qwen3.5 (0.8B to 9B) | Apache-2.0 | Qwen2.5-3B is non-commercial and excluded | Re-read on approval |
| LIC-10 | Gemma 4 E4B, Phi-4-mini (TE-04 comparisons) | Apache-2.0; MIT | Only if chosen | Re-read if chosen |
| LIC-11 | VoxCPM2 | Code and weights Apache-2.0 | Its usage terms forbid impersonation and ask that AI content be labelled; their legal force is NV. Labelling is planned anyway ([AI_ENGINE.md](../04-engines/AI_ENGINE.md) §10) | Legal review of the usage terms |
| LIC-12 | Piper voices | Per voice | Only commercially cleared English voices (for example `ljspeech`, `libritts`, CC0 voices); `lessac`, `ryan`, `hfc_*` and `kss` are excluded | Each voice re-read on approval |
| LIC-13 | MeloTTS Korean | MIT code | The Korean model's training-data licence is NV | NV |
| LIC-14 | Background removal: U²-Net, IS-Net, BiRefNet | U²-Net code Apache-2.0; BiRefNet MIT | **U²-Net weights licence NV**; BRIA RMBG-1.4 and 2.0 are non-commercial and excluded, which also excludes rembg's default model | NV; checked before TE-06 |

## 5. What users make

| ID | Item | Facts | Status |
|---|---|---|---|
| LIC-15 | Exported video using the bundled fonts | The OFL does not cover documents and images made with the fonts; video is not mentioned, so treating video like images is an inference (TECH_STACK §8) | Legal review |
| LIC-16 | AI-generated assets and voice | Generated takes and images are stored in the project and labelled as AI-generated ([AI_ENGINE.md](../04-engines/AI_ENGINE.md) §10). Who owns them, and what the models' terms allow, depends on each model (§4) | Legal review with LIC-11 |

## 6. At release

The release checklist ([RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md) §3 item 6) requires:
1. **Third-party notices** generated from the shipped packages, reviewed, and shown in the app (About) and installed with it.
2. **The FFmpeg build** matches LIC-04: its configure line shows no GPL or non-free parts, and its source is available as required.
3. **No OpenH264 in the shipped build** unless the legal review (PQ-16) clears it. BtbN's LGPL build compiles OpenH264 in, so the build used in TE-07 may not be the build that ships.
4. **Every catalogue model's licence** matches §4, and nothing excluded in TECH_STACK §12 is reachable.
5. **The open legal reviews** (PQ-16, PQ-18, LIC-11, LIC-15) are closed, or the affected item is left out of the release.

## 7. Open questions

| ID | Question | Recommendation | Owner |
|---|---|---|---|
| PQ-03 | Distribution model: free, paid or open source? It decides LIC-01 and affects LIC-05 | Decide before the first public build | Owner |
| PQ-16 | Codec licensing and the LGPL v3 FFmpeg build | Legal review before release | Owner |
| PQ-18 | Piper's GPL licence as a separate program | Legal review before shipping Piper | Owner |

## 8. Phase 7 verification (Stage H, 2026-12-12)

A technical-researcher review against official sources, accessed 2026-12-12. It is research, not legal advice. **Open source is not taken to mean commercially safe.** The rows above keep their original text; these notes add to them.

| ID | Finding | Source (accessed 2026-12-12) | Status |
|---|---|---|---|
| LIC-04 | The LGPL compliance list is confirmed: no `--enable-gpl` or `--enable-nonfree`, dynamic linking, ship the source and configure line, attribution, and no reverse-engineering ban. FFmpeg states that it does not know whether it uses patented algorithms. **Every Phase 7 encode used the Homebrew GPL build, and no LGPL build was tested on macOS** (PF-10) | https://ffmpeg.org/legal.html | VERIFIED (conditions); build NOT TESTED |
| LIC-07 | Piper's code is GPL-3.0 | https://github.com/OHF-Voice/piper1-gpl | VERIFIED; espeak-ng's licence NOT VERIFIED |
| LIC-08 | Rhubarb is MIT. Bundled parts are under MIT, BSD and Boost licences, plus one WTFPL part. The macOS binary is x86_64 and unsigned; no checksum is published, so the locally computed SHA-256 is in DEPENDENCIES | https://raw.githubusercontent.com/DanielSWolf/rhubarb-lip-sync/master/LICENSE.md (master branch, not the 1.14.0 zip) | VERIFIED |
| LIC-09 | Qwen3.5-4B is Apache-2.0, with no extra restriction on the model card | https://huggingface.co/Qwen/Qwen3.5-4B | VERIFIED; training-data provenance not stated |
| LIC-11 | The VoxCPM2 weights are Apache-2.0, "free for commercial use". The card forbids impersonation, fraud and disinformation, asks that AI output be labelled, and names no training data. **The code licence is not stated on the card** | https://huggingface.co/openbmb/VoxCPM2 | Weights VERIFIED; code licence NOT VERIFIED; usage terms need legal review |
| LIC-12 | The `en_US-ljspeech-high` card states that the dataset is public domain and sets no restriction; no separate model licence is stated | https://huggingface.co/rhasspy/piper-voices/raw/main/en/en_US/ljspeech/high/MODEL_CARD | VERIFIED (card) |
| LIC-14 | The U²-Net repository is Apache-2.0, but **no licence is stated for the weights**, and the training data (DUTS) is "all rights reserved" per DEPENDENCIES. The weights used came from the rembg release mirror; that copy's authenticity is NOT VERIFIED (no upstream hash) | https://github.com/xuebinqin/U-2-Net | Evaluation only; **not shippable** |

**Not verified at the source in Phase 7:**
- the licences of Electron, PixiJS, FastAPI, uvicorn, onnxruntime and Ollama;
- the 149 transitive packages of voxcpm;
- the AAC patent position.

**Owner decision:** a legal review before any shipping decision (PQ-16, PQ-18, LIC-11).

## 9. Phase 8: distribution status for the MVP (2026-12-12)

Nothing is declared commercially safe until the release legal review (§6). "Ship" means bundled in the installer.

| Component | Develop with | Ship in the MVP | Status |
|---|---|---|---|
| Electron, React, PixiJS, Zustand, Immer, zod | Yes | Yes, with notices | Licences from DEPENDENCIES; Electron and PixiJS not re-verified at source |
| FFmpeg, LGPL build | Yes | Yes, if DEV-033 and the legal review pass | §8; no build tested |
| FFmpeg, GPL build; libx264 | Measurement only | **No** | GPL |
| H.264 and AAC via platform encoders | Yes | Pending patent position (PQ-16) | Open legal question |
| Fonts: Inter, Noto Sans Khmer, Noto Sans KR | Yes | Yes, with the OFL notice | As §3 (not re-verified in Phase 8) |
| Lucide icons | Yes | Yes, with notice | Not re-verified |
| Qwen3.5 4B, Ollama | Evaluation | **No** (AI Director Deferred) | — |
| VoxCPM2 | Evaluation | **No** (gate not passed) | Code licence NOT VERIFIED; usage restrictions |
| Piper | Evaluation | **No** | GPL-3.0 (PQ-18) |
| U²-Net weights | Evaluation | **No** | No licence |
| Rhubarb | Evaluation | **No** (gate not passed) | MIT plus bundled notices |
| Demo and fixture art, voice samples | Tests | Only if licensed for it (DEV-002) | Fixture pack created 2026-12-15 (DEV-002): drawn and synthesised by `app/scripts/make-fixture-pack.mjs`, no third-party material and no voice samples (the WAV files are tones); under the repository's terms, which are not yet chosen (LIC-01) |

**Unresolved legal questions:** PQ-16 (FFmpeg build, H.264 and AAC patents), PQ-18 (Piper), VoxCPM2 terms and training data. They block release, not architecture.

## 10. DEV-033 research (2026-12-16)

A technical-researcher review for DEV-033, accessed 2026-12-16; the build findings are in [TECH_STACK.md](../03-architecture/TECH_STACK.md) §7.1.
- **It records what the sources say. It is not legal advice.**
- The legal texts were read through a summarising tool, so read them in full before the legal review relies on them.
- The rows above keep their original text.

| ID | Finding | Source (accessed 2026-12-16) | Status |
|---|---|---|---|
| LIC-04 | **FFmpeg's legal page** has 18 checklist items and no date. Those that bind a shipped build: the exact source, the configure line and a diff, on the same server as the binary; a notice on the download page, in the About box and in the EULA; no reverse-engineering ban; no renaming or obfuscating the libraries; the same for each LGPL library compiled in. Three items name LGPL 2.1. The page never mentions version 3, or running `ffmpeg` as a separate program | https://ffmpeg.org/legal.html | VERIFIED |
| LIC-04 | **BtbN's "lgpl" builds** are LGPL v3 and contain OpenH264, opencore-amr and gmp (TECH_STACK §7.1). A self-built build without those parts reports LGPL 2.1 or later | BtbN scripts; FFmpeg `configure` at n9.1 | VERIFIED |
| LIC-04 | **What LGPL v3 §4 adds, as read:** the library's notice wherever the app shows copyright notices at run time; copies of the GPL and LGPL; and "Installation Information" where GPL v3 §6 requires it (defined there for "User Products") | https://www.gnu.org/licenses/lgpl-3.0.en.html · https://www.gnu.org/licenses/gpl-3.0.txt | VERIFIED (as read); how it applies to the app is for PQ-16 |
| LIC-05 | **Via LA AVC/H.264** (page updated 2026-11-01): up to 100,000 units a year free, per affiliated group; then USD 0.20 a unit, and USD 0.10 above 5 million; annual cap USD 9.75 million. A unit is an encoder, a decoder or both | https://www.via-la.com/licensing-2/avc-h-264/ | VERIFIED (page); only the licence agreement is definitive |
| LIC-05 | **Via LA AAC:** makers of end-user encoders and decoders need a licence. USD 0.98 down to USD 0.10 a unit. Initial fee USD 15,000, or USD 1,000 for small entities (15 or fewer employees and under USD 1 million revenue). No free tier is stated | https://www.via-la.com/licensing-2/aac/ | VERIFIED (page, undated) |
| LIC-05 | **Microsoft's notice** licenses H.264 "for the personal and non-commercial use of a consumer". It does not say who holds the licence when a third-party app calls the Windows encoder. No Apple statement was read: the macOS licence PDF could not be read | https://www.microsoft.com/licensing/terms/product/Notices/OL | VERIFIED (notice); the app's position NOT VERIFIED |
| LIC-05 | **OpenH264:** Cisco pays the fees only for its own binary, downloaded separately to the user's device. A product built from the source is not covered | https://www.openh264.org/BINARY_LICENSE.txt · https://www.openh264.org/faq.html | VERIFIED |
| LIC-02 | **Electron 45** builds Chromium's FFmpeg with proprietary codecs. That library's licences are BSD-2-Clause, BSD-3-Clause, ISC, LGPL-2.1 and MIT. Electron's documentation says nothing on third-party notices | https://raw.githubusercontent.com/electron/electron/v45.0.0/build/args/all.gn · https://chromium.googlesource.com/chromium/third_party/ffmpeg/+/refs/heads/master/README.chromium | VERIFIED; notices NOT VERIFIED |

**Draft questions for the legal review (PQ-16).**
1. Does starting `ffmpeg` as a separate program, with arguments and pipes, bring LGPL duties onto the app, or only onto us as distributors of FFmpeg?
2. Is an LGPL 2.1-or-later build preferable to LGPL v3, given the app's own licence (LIC-01, PQ-03)?
3. Under LGPL v3, is a desktop app a "User Product" that needs "Installation Information"?
4. Does LGPL v3's patent language interact with any codec licence held by us, Microsoft or Apple?
5. Is hosting the exact source ourselves enough, given that BtbN ships no source and deletes daily builds?
6. How must the notices on the download page, in the About box and in the EULA be worded, for LGPL 2.1 and for v3?
7. On macOS, does changing a library's install name count as renaming it under the checklist?
8. Is the app an H.264 "unit" when it calls the operating system's encoder, and does the free tier apply? What do Microsoft's consumer notice and Apple's licence mean for a commercial app?
9. Does shipping FFmpeg's `aac` encoder make the app an AAC encoder product? Would the operating system's AAC encoder change that?
10. Is a build with OpenH264 compiled in, even unused, a problem?
11. Do exported videos raise H.264 distribution fees for users?
12. How should the notices for Electron's FFmpeg and our separate FFmpeg be arranged?
13. Which MinGW-w64 runtime notices apply to a Windows self-build?

## 11. Release-checklist dry run (DEV-151, 2026-12-16)

The first notices were generated for review from the M9 stage 1 Windows build (`main` at `c5e9624`). Where each §6 item stands: [DEV-151](../05-development/tasks/DEV-151.md).
- **Generator:** `pnpm notices` (from `app/`) runs `app/scripts/third-party-notices.mjs`. It walks the production dependencies and writes the git-ignored `app/release/third-party-notices.txt` with each package's licence and notice files.
- **Shipped packages** (TESTED):
  - The generator finds the 25 production packages (the same count as `pnpm licenses list --prod`).
  - It also finds `tailwindcss` 4.3.5, a development dependency whose base CSS ships in the renderer with its licence banner.
  - Two production packages hold only type declarations and do not ship: `@types/earcut` and `@webgpu/types`.
  - The 24 that ship: 18 MIT, 3 OFL-1.1 (the fonts, LIC-03), 2 ISC and 1 BSD-3-Clause. Every one has a licence file.
  - A bundled package without a licence banner is not found, so the review compares the notices with the built `out/` folder.
- **LIC-02 names only direct packages.** The packages pixi.js brings in ship too, among them `earcut` (ISC) and `tiny-lru` (BSD-3-Clause, whose notice must come with a binary distribution). They are in the generated notices.
- **Electron's notices** (TESTED, file listing; this answers part of the NV in LIC-02):
  - The build folder holds `LICENSE.electron.txt` and `LICENSES.chromium.html`, which has 503 entries, among them `ffmpeg`, `Node.js` and `OpenH264`.
  - Whether Electron 45's binary contains OpenH264 is NOT VERIFIED; it bears on question 10 above and on PQ-16.
- **Still open for §6 item 1:** the notices are not reviewed, not shown in the app (no About) and not installed beside Electron's two files.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage H: LIC-01 to LIC-16 by obligation, release checks and open questions; the missing project licence recorded as LIC-01 |
| 2026-12-12 | §8 added in Phase 7, Stage I: licence verification from the Stage H review |
| 2026-12-12 | Phase 8: §9 distribution status for the MVP |
| 2026-12-15 | M8: §9, the fixture pack's status (DEV-002) |
| 2026-12-16 | §10 added: DEV-033 research on FFmpeg licence obligations and codec patents, with draft questions for the legal review (PQ-16) |
| 2026-12-16 | §11 added: release-checklist dry run (DEV-151), the first generated notices, the shipped package set and Electron's notice files |
| 2026-12-16 | DEV-151 review: §11 counts updated (Tailwind CSS found in the built renderer) |
