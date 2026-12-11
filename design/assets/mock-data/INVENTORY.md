# Mock data inventory (generated)

Every top-level data constant in each artboard, as extracted by `tools/extract/extract.js` into `assets/mock-data/<Artboard>.json`. Names ending in `()` are zero-argument factory functions whose return value was captured. Helper functions are omitted. Regenerate: `node tools/extract/extract.js && node tools/extract/mock-inventory.js`.

## AIStudio

Source: `prototype/project/AIStudio.dc.html` · JSON: `assets/mock-data/AIStudio.json`

| Constant | Shape | Sample (first item) |
|---|---|---|
| `SCRIPT` | string | "ALEX: Hi! Today we're learning how Apache Kafka works.\nMIA: What exactly is Apache Kafka?\nALEX: It's a distributed event streaming platf… |
| `SPK` | 6 × string | "Alex" |
| `CAST` | 5 keys: Alex, Mia, Teacher Kim, Sophea, Robo Guide |  |
| `LVL` | 3 keys: ok, warn, err |  |
| `VDEF` | 6 keys: Alex, Mia, Narrator, Teacher Kim, Sophea, Robo Guide |  |
| `VLANG` | 2 keys → string: Sophea · Khmer, Jiwoo · Korean |  |
| `LIB` | 3 keys: char, bg, obj |  |
| `TINT` | 3 keys → string: char, bg, obj |  |
| `BGS` | 2 × {k, n, from, lib} | {"k":"bg1","n":"Modern office","from":"Library · 3840×2160","lib":"Modern office"} |
| `OBJS` | 7 × {k, n, from, thumb, lib, miss, c} | {"k":"o1","n":"Laptop & desk","from":"Library · Laptop","thumb":"PNG","lib":"Laptop"} |
| `CAMS` | 7 × string | "Wide shot" |
| `SC0` | 5 × {no, title, dur, desc, prompt, bg, chars, objs, actions, cam, sfx, tr, wall, floor, board, boardOp, ax} | {"no":"01","title":"Introduction","dur":12,"desc":"Alex greets viewers in the office while Mia listens.","prompt":"Friendly opening in a br… |
| `EXAMPLES` | 4 × tuple[2] | ["Kafka explainer","A 60-second explainer for beginner developers: Alex explains how Apache Kafka moves messages from producers through top… |
| `TASKS` | 9 × string | "Analyzing script" |
| `FAIL_T` | number | 5 |
| `SBST` | 4 × string | "Reading your content" |
| `DURS` | 4 keys: About 30 seconds, About 60 seconds, 2–3 minutes, 5+ minutes |  |
| `MODES` | 3 × tuple[2] | ["Script","Paste or upload a finished script"] |
| `DEMO` | 5 keys: lines, dirs, names, words, est |  |

## AudioText

Source: `prototype/project/AudioText.dc.html` · JSON: `assets/mock-data/AudioText.json`

| Constant | Shape | Sample (first item) |
|---|---|---|
| `SUBS` | 11 × tuple[4] | [0,4,"Alex","Hi! Today we're learning how Apache Kafka works."] |
| `KM` | 11 × string | "សួស្តី! ថ្ងៃនេះយើងរៀនពីរបៀបដែល Apache Kafka ដំណើរការ។" |
| `KO` | 11 × string | "안녕하세요! 오늘은 Apache Kafka의 작동 방식을 배워요." |
| `DICT` | 11 × {en, km, ko} | {"en":"Hi! Today we're learning how Apache Kafka works.","km":"សួស្តី! ថ្ងៃនេះយើងរៀនពីរបៀបដែល Apache Kafka ដំណើរការ។","ko":"안녕하세요! 오늘은 Apac… |
| `LG` | 3 keys: en, km, ko |  |
| `LORD` | 3 × string | "en" |
| `WHO_C` | 5 keys → string: Alex, Mia, Teacher Kim, Sophea, Narrator |  |
| `IC` | 23 keys → string: play, pause, stop, scissors, trimS, trimE, diamond, sync, beat, info, warn, err, ok, plus, upload, download, trash, merge, lang, spark, volX, solo, hand |  |
| `BASE` | 3 keys: voice, music, sfx |  |
| `KIND_C` | 3 keys → string: voice, music, sfx |  |
| `FXDEF` | 4 × {k, n, kinds, tip} | {"k":"nr","n":"Noise reduction","kinds":["voice","music","sfx"],"tip":"Reduces background hiss (simulated)"} |
| `LIB0` | 9 × tuple[3] | ["Lo-fi tech bed","Music",60] |
| `TT` | 6 × tuple[3] | ["title","Title card","How Apache Kafka Works"] |
| `NID` | number | 44 |
| `SEG` | 0 keys → string:  |  |
| `CREST` | 3 keys: voice, music, sfx |  |
| `CAL` | number | 0.6524279102414194 |

## Audit

Source: `prototype/project/Audit.dc.html` · JSON: `assets/mock-data/Audit.json`

| Constant | Shape | Sample (first item) |
|---|---|---|
| `F` | 189 × tuple[9] | ["S01","C","Home","New Project dialog","Broken interaction","\"Create project\" opens the finished Kafka demo in the editor although the hi… |
| `SUM` | 3 × tuple[2] | ["What already works","The editor canvas (drag, resize, rotate, trim, split, snap), the Export and AI Models screens, Voice Studio’s engine… |
| `FLOW` | 9 × tuple[3] | ["Create project","Home · New project","Home.dc.html"] |
| `SEV` | 4 keys: C, H, M, L |  |
| `STAT` | 4 keys: F, P, D, O |  |

## Characters

Source: `prototype/project/Characters.dc.html` · JSON: `assets/mock-data/Characters.json`

| Constant | Shape | Sample (first item) |
|---|---|---|
| `PX` | number | 20 |
| `J0` | 16 keys: head, neck, chest, hip, lSh, lEl, lHa, rSh, rEl, rHa, lHi, lKn, lFo, rHi, rKn, rFo |  |
| `KEYS` | 16 × string | "head" |
| `JN` | 16 keys → string: head, neck, chest, hip, lSh, lEl, lHa, rSh, rEl, rHa, lHi, lKn, lFo, rHi, rKn, rFo |  |
| `BN` | 15 keys → string: chest, neck, head, lSh, lEl, lHa, rSh, rEl, rHa, lHi, lKn, lFo, rHi, rKn, rFo |  |
| `PAR` | 15 keys → string: chest, neck, head, lSh, lEl, lHa, rSh, rEl, rHa, lHi, lKn, lFo, rHi, rKn, rFo |  |
| `DOWN` | 4 keys: lEl, lHa, rEl, rHa |  |
| `POSES` | 14 keys: idle, wave, point, think, cheer, shrug, breathe, walkA, walkB, nod, jump, sit, slide, fade |  |
| `HAIR` | 5 keys → string: short, bob, bun, long, robot |  |
| `THAIR` | 5 keys → string: short, bob, bun, long, robot |  |
| `EXPR` | 8 × tuple[2] | ["Neutral","Default"] |
| `FP` | 8 keys: Neutral, Happy, Sad, Surprised, Angry, Thinking, Serious, Wink |  |
| `PARTS` | 13 × tuple[3] | ["head","Head","neck"] |
| `ORDER0` | 13 × string | "legU" |
| `ANIMS` | 12 × tuple[5] | ["Idle breathe","2.0s loop","all","idle","breathe"] |
| `MOUTHS` | 7 × tuple[5] | ["rest","Closed / Rest","pauses, silence","M14 28h12","none"] |
| `VOICES` | 6 × tuple[7] | ["Alex · warm EN","VoxCPM2","Local · GPU","English","Warm, mid pitch",1,"en"] |
| `SAMPLE` | 3 keys → string: en, km, ko |  |
| `LINES` | 11 × tuple[3] | ["00:00","Alex","Hi! Today we’re learning how Apache Kafka works."] |
| `LIB` | 3 × tuple[4] | ["Server rack","server_rack.png","1024×1024 · 240 KB","data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%… |
| `KIND` | 6 keys: ok, warn, err, info, todo, na |  |
| `TC` | 3 keys → string: Static, Sprite, Rigged |  |
| `EYE` | string | "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" |
| `EYE_OFF` | string | "M3 3l18 18M10.6 5.1A9.8 9.8 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.9 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 … |
| `MSLOT` | number | 24 |
| `MIA_POSES` | 6 × {n, k, f, u} | {"n":"Idle","k":"idle","f":"mia_idle.png","u":null} |
| `CAST0` | 5 × {id, n, type, desc, voice, skin, shirt, pants, hair, style, wall, floor, file, dims, scope, inScene, imgPose, imgFace, face, cut, rig, hairSplit, savedPoses, anims, poses, faces, mouthsAll} | {"id":"alex","n":"Alex","type":"Rigged","desc":"Software developer who explains Kafka","voice":"Alex · warm EN","skin":"#E6B48F","shirt":"#… |

## DesignSystem

Source: `prototype/project/DesignSystem.dc.html` · JSON: `assets/mock-data/DesignSystem.json`

| Constant | Shape | Sample (first item) |
|---|---|---|
| `COLORS` | 23 × tuple[5] | ["bg/app","#111318","App background","#F1F3F5","text"] |
| `LIGHT` | 14 × tuple[5] | ["bg/app","#F4F5F8","App background","#15181E","text"] |
| `SIZES` | 4 × tuple[3] | ["sm","26 px · 12 px text","Toolbars, table rows, chips, inline row actions, inspector inputs"] |
| `SHORTCUTS` | 8 × tuple[2] | ["Command palette",["Ctrl","K"]] |
| `TRACKS` | 10 × tuple[2] | ["Background","#4A7BD0"] |
| `CMDS` | 16 × tuple[4] | ["New project","File","Ctrl+N","M12 5v14M5 12h14"] |
| `TREE` | 10 × tuple[5] | ["g1","Text & Subtitles",0,"#E07A5F","Group"] |

## Export

Source: `prototype/project/Export.dc.html` · JSON: `assets/mock-data/Export.json`

| Constant | Shape | Sample (first item) |
|---|---|---|
| `PLAT` | 7 × tuple[4] | ["YouTube","16:9","1080p",30] |
| `ASP` | 6 keys: 16:9, 9:16, 1:1, 4:5, 4:3, 21:9 |  |
| `RES` | 6 keys: 480p, 720p, 1080p, 1440p, 4K, Custom |  |
| `CODECS` | 7 keys: MP4, MOV, WebM, GIF, PNG sequence, WAV, MP3 |  |
| `FKIND` | 7 keys → string: MP4, MOV, WebM, GIF, PNG sequence, WAV, MP3 |  |
| `EXT` | 7 keys → string: MP4, MOV, WebM, GIF, PNG sequence, WAV, MP3 |  |
| `QUAL` | 4 keys: Draft, Standard, High, Maximum |  |
| `SCENES` | 5 × tuple[3] | [0,12,"Introduction"] |
| `LEN` | number | 60 |
| `IC` | 11 keys → string: pause, play, x, retry, folder, trash, up, check, warn, info, clock |  |
| `KAFKA` | 5 keys → string: proj, wall, floor, c1, c2 |  |
| `J0` | 6 × {id, name, file, folder, fmt, w, h, fps, frames, mb, state, p, when, proj, wall, floor, c1, c2, low, err} | {"id":1,"name":"Export · YouTube 1080p","file":"How_Apache_Kafka_Works_YouTube.mp4","folder":"D:\\MotionStudio\\Exports","fmt":"MP4 · H.264… |
| `RANK` | 3 keys: run, paused, queued |  |

## Home

Source: `prototype/project/Home.dc.html` · JSON: `assets/mock-data/Home.json`

| Constant | Shape | Sample (first item) |
|---|---|---|
| `IC` | 17 keys → string: home, proj, ai, tpl, asset, user, mic, exp, cpu, set, help, plus, doc, imp, flow, film, bones |  |
| `PK` | string | "motionstudio.home.prefs" |
| `PATH` | string | "D:\\MotionStudio\\Projects" |
| `P0` | 8 × {id, name, demo, mod, ord, dur, res, ar, fps, fav, wall, floor, board, boardInk, boardTxt, c1, c2, href, font, example} | {"id":"p1","name":"How Apache Kafka Works","demo":true,"mod":"Edited 12 min ago","ord":1,"dur":"01:00","res":"1920×1080","ar":"16:9","fps":… |
| `RATIOS` | 7 × tuple[7] | ["16:9","YouTube · landscape","Landscape",16,9,["1280×720","1920×1080","2560×1440","3840×2160"],"1920×1080"] |
| `TPL` | 11 × tuple[10] | ["Educational videos","Explainer · 3 key ideas","1:00","16:9",5,"2 characters, 1 background","Learn","#4F7BD8","#FBFCFE","#3B2F9E"] |
| `MODES` | 5 × tuple[5] | ["blank","Blank project","Empty timeline","M12 5v14M5 12h14","#A0A7B4"] |
| `MODE_NAME` | 4 keys → string: blank, ai, script, tpl |  |
| `LBL` | 5 keys → string: blank, ai, script, tpl, import |  |
| `HINT` | 5 keys → string: blank, ai, script, tpl, import |  |
| `WF` | 9 × tuple[4] | ["Create project","Home","Name, format and storage",""] |
| `KEYS_HOME` | 8 × tuple[2] | ["/","Search projects"] |
| `KEYS_EDIT` | 8 × tuple[2] | ["Space","Play / pause"] |
| `FILTERS` | 5 × string | "All" |
| `SORTS` | 3 × string | "Last modified" |
| `NP0()` | 11 keys → string: name, desc, loc, tpl, color, ratio, res, fps, sr, cw, ch |  |

## Library

Source: `prototype/project/Library.dc.html` · JSON: `assets/mock-data/Library.json`

| Constant | Shape | Sample (first item) |
|---|---|---|
| `IC` | 13 keys → string: img, box, film, music, mic, font, diag, tpl, user, rack, laptop, play, pause |  |
| `CATC` | 11 keys → string: Backgrounds, Characters, Objects, Images, Videos, Music, Sound effects, Voice recordings, Fonts, SVG graphics, Templates |  |
| `CATIC` | 8 keys → string: Backgrounds, Characters, Objects, Images, Videos, Fonts, SVG graphics, Templates |  |
| `NAMEIC` | 3 keys → string: Server rack, Laptop, Kafka topic diagram |  |
| `AUD` | 3 × string | "Music" |
| `FOLDERS` | 4 × string | "Kafka project" |
| `SCN` | 5 keys: office, board, evening, server, class |  |
| `FIG` | 5 keys: Alex, Mia, Teacher Kim, Robo Guide, Sophea |  |
| `DUO` | 2 × {x, h, hy, shirt, skin, hr} | {"x":14,"h":52,"hy":59,"shirt":"#4F7BD8","skin":"#E6B48F","hr":"50%"} |
| `FONTFAM` | 2 keys → string: Noto Sans Khmer, Noto Sans KR |  |
| `FONTSAMPLE` | 2 keys → string: Noto Sans Khmer, Noto Sans KR |  |
| `WARN` | 3 keys → string: Robo Guide, Teacher Kim, robo_guide_full.png |  |
| `CARDWARN` | 2 keys → string: Robo Guide, Teacher Kim |  |
| `ASSET0` | 26 × {id, kind, cat, n, dims, size, tag, folder, used, alpha, look, recent, src, imported, ext, proj} | {"id":"a0","kind":"asset","cat":"Backgrounds","n":"Modern office","dims":"3840×2160","size":"2.4 MB","tag":"office","folder":"Kafka project… |
| `ACATS` | 14 × string | "All assets" |
| `MOT` | 18 × {id, kind, cat, n, dur, loop, compat, kf, ease, arm, head} | {"id":"m0","kind":"motion","cat":"Idle","n":"Breathe idle","dur":2,"loop":true,"compat":"Rigged · Sprite","kf":"bob","ease":"ease-in-out","… |
| `MCATS` | 19 × string | "All motions" |
| `EFX` | 21 × {id, kind, cat, n, set, filter, ov, ovs, trA, trB} | {"id":"e0","kind":"effect","cat":"Effects","n":"Blur","set":"Lens · 0–40 px","filter":"blur(2px)","ov":"none","ovs":"auto"} |
| `ECATS` | 4 × string | "All" |
| `TPL0` | 11 × {id, kind, cat, n, dur, ar, scenes, req, word, c, board, ink, custom, from} | {"id":"t0","kind":"template","cat":"Educational videos","n":"Explainer · 3 key ideas","dur":"1:00","ar":"16:9","scenes":5,"req":"2 characte… |
| `TCATS` | 13 × string | "All templates" |
| `TL` | 4 keys: 16:9, 9:16, 1:1, 4:5 |  |
| `DIRT` | 4 keys → string: Left, Right, Toward, Away |  |
| `PATHS` | 4 × string | "In place" |
| `PATHINFO` | 4 keys → string: In place, Left → right, Arc, Custom (simulated) |  |

## Main

Source: `prototype/project/Main.dc.html` · JSON: `assets/mock-data/Main.json`

| Constant | Shape | Sample (first item) |
|---|---|---|
| `I` | 80 keys → string: play, pause, prev, next, start, loop, undo, redo, eye, eyeOff, lock, unlock, chev, chevR, plus, search, film, user, image, box, music, mic, type, cc, wave, wan… |  |
| `COL` | 11 keys → string: bg, char, obj, fx, text, sub, vo, music, sfx, cam, img |  |
| `KIND` | 11 keys: bg, char, obj, fx, text, sub, vo, music, sfx, cam, img |  |
| `DUR` | number | 60 |
| `SUBS` | 11 × tuple[4] | [0,4,"Alex","Hi! Today we're learning how Apache Kafka works."] |
| `SCENES` | 5 × tuple[3] | [0,12,"Introduction"] |
| `SCOL` | 5 × string | "#7C6CF2" |
| `UID` | number | 200 |
| `EASE` | 4 keys: Linear, Ease-in, Ease-out, Ease-in-out |  |
| `PROPS` | 8 keys → string: x, y, sc, r, o, zoom, px, py |  |
| `L0()` | 13 × {r, o, sc, vis, lock, fh, fv, blend, mask, shadow, border, br, ct, sat, anchor, fxs, exp, keys, id, name, kind, rt, x, y, w, h, zoom, px, py, shake, track, preset, par, grp, text, font, weight, subStyle, fxv, pose, anim, speed, face, expr, eyes, blink, lip, voice, parts, kids, rig, textual, bgv, vol, pan, fi, fo, aspd, nr, norm, duck} | {"r":0,"o":100,"sc":100,"vis":true,"lock":false,"fh":false,"fv":false,"blend":"normal","mask":"None","shadow":false,"border":false,"br":100… |
| `T0()` | 13 × {id, n, kind, mute, solo, lock, vis, col} | {"id":"tcam","n":"Camera","kind":"cam","mute":false,"solo":false,"lock":false,"vis":true,"col":false} |
| `CL0()` | 59 × {id, t, s, d, n, ly, text, spk, fxv, tr, anim, bgv, pend, fadeIn, fadeOut} | {"id":"c228","t":"tcam","s":0,"d":12,"n":"Wide shot","ly":"cam"} |
| `ASSETS` | 13 keys: media, characters, backgrounds, objects, audio, voiceover, text, subtitles, animations, effects, transitions, templates, ai |  |
| `TOOLS` | 13 × tuple[3] | ["media","Media","M3 3h18v18H3zM7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4"] |
| `SHORT` | 8 keys → string: characters, backgrounds, voiceover, subtitles, animations, transitions, templates, effects |  |
| `BGV` | 6 keys: office, evening, server, classroom, city, whiteboard |  |
| `BGMAP` | 6 keys → string: Modern office, Office · evening, Server room, Classroom, City night, Whiteboard wall |  |
| `CHARC` | 5 keys: Alex, Mia, Teacher Kim, Robo Guide, Sophea (សុភា) |  |
| `FXV` | 7 keys → string: Glow, Blur, Data particles, Rain, Snow, Vignette, Vintage |  |
| `LFX` | 6 × string | "Blur" |
| `EXPR` | 8 × string | "Neutral" |
| `MOUTH` | 9 keys: Neutral, Happy, Wink, Surprised, Thinking, Sad, Angry, Serious, Talk |  |
| `POSE` | 4 keys: Standing, Pointing, Hands on hips, Arms crossed |  |
| `ALIAS` | 13 keys: cam, alex, mia, title, sub, fx, bubble, diagram, desk, bg, music, vo, sfx |  |
| `GENERIC` | 13 × string | "character" |
| `WS` | 6 × string | "Standard Editing" |
| `QFPS` | 4 keys: Full, Half, Quarter, Proxy |  |
| `SK` | 50 × tuple[4] | ["new","New project","File","Ctrl+N"] |
| `KMAP` | 61 keys → string: Ctrl+N, Ctrl+O, Ctrl+S, Ctrl+I, Ctrl+E, Ctrl+Z, Ctrl+Shift+Z, Ctrl+X, Ctrl+C, Ctrl+V, Ctrl+A, Ctrl+D, Del, F2, Ctrl+G, Ctrl+Shift+G, Shift+L, Shift+H, Ctrl+], … |  |
| `REMAP` | 3 keys → string: Ctrl+R, Ctrl+L, Ctrl+0 |  |
| `TASKS0()` | 8 × {id, n, tool, gpu, st, p, rate, href, hl, err} | {"id":"t1","n":"Export · YouTube 1080p","tool":"H.264 NVENC","gpu":true,"st":"run","p":42,"rate":1.2,"href":"Export.dc.html","hl":"Export M… |

## Models

Source: `prototype/project/Models.dc.html` · JSON: `assets/mock-data/Models.json`

| Constant | Shape | Sample (first item) |
|---|---|---|
| `IC` | 23 keys → string: lang, cut, voice, seg, pose, lip, asr, img, vid, all, check, warn, x, dl, up, cloud, clock, pause, play, retry, dot, render, shield |  |
| `CATS` | 10 × tuple[3] | ["all","All models","all"] |
| `TINT` | 10 keys: lang, cut, voice, seg, pose, lip, asr, img, vid, render |  |
| `DEV` | 3 keys: k, l, o |  |
| `MDIR` | string | "D:\\MotionStudio\\Models" |
| `M0` | 14 × {id, n, cat, prov, ver, size, gb, ram, vram, lic, st, compat, desc, uses, path, cfgDef, cfg, test, why, err, newVer} | {"id":"qwen7","n":"Qwen2.5 7B Instruct","cat":"lang","prov":"local","ver":"2.5 · Q4_K_M","size":"4.7 GB","gb":4.7,"ram":"8 GB","vram":"6 GB… |
| `KAFKA` | string | "How Apache Kafka Works" |
| `T0` | 8 × {id, n, model, kind, proj, p, el, st, gpu, exp, frames, vram, res, stages, href, failAt, failStage, err, log, fix} | {"id":"t1","n":"Export · YouTube 1080p","model":"H.264 · NVENC","kind":"render","proj":"How Apache Kafka Works","p":0.42,"el":44,"st":"run"… |

## Preview

Source: `prototype/project/Preview.dc.html` · JSON: `assets/mock-data/Preview.json`

| Constant | Shape | Sample (first item) |
|---|---|---|
| `SCENES` | 5 × tuple[3] | [0,12,"Introduction"] |
| `SCOL` | 5 × string | "#7C6CF2" |
| `SUBS` | 11 × tuple[4] | [0,4,"Alex","Hi! Today we're learning how Apache Kafka works."] |
| `FPS` | number | 30 |
| `IC` | 3 keys → string: ok, warn, info |  |

## Settings

Source: `prototype/project/Settings.dc.html` · JSON: `assets/mock-data/Settings.json`

| Constant | Shape | Sample (first item) |
|---|---|---|
| `LS` | string | "motionstudio.settings.v1" |
| `PAL` | 2 keys: Dark, Light |  |
| `DENS` | 2 keys: Compact, Comfortable |  |
| `ACC` | 5 × tuple[2] | ["Violet","#6C5CE7"] |
| `VERSION` | string | "MotionStudio AI 0.9.0 · prototype" |
| `D` | 43 keys: lang, theme, accent, density, fsz, motion, contrast, launch, workspace, updates, res, fps, autosave, undo, snapPh, snapClip, waves, thumbs, ease, trans, pq, ac… |  |
| `SECS` | 9 × tuple[4] | ["general","General","Language, theme, startup and how the app looks.","M12 15a3 3 0 100-6 3 3 0 000 6zM19 12l2-1-1-3-2 .2-1.3-1.3.2-2-3-1-… |
| `KS` | 43 × tuple[4] | ["new","New project","File","Ctrl+N"] |
| `KN` | 11 keys → string:  , ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Delete, Escape, =, -, PageUp, PageDown |  |
| `TOPICS` | 10 × tuple[7] | ["start","Getting started","Set up local AI and create your first project.","Welcome.dc.html","Open welcome setup","M5 12h14M13 6l6 6-6 6",… |
| `LIC` | 12 × tuple[2] | ["Qwen2.5 7B Instruct","Apache-2.0"] |
| `IC` | 4 keys → string: keys, art, about, sec |  |

## Storyboard

Source: `prototype/project/Storyboard.dc.html` · JSON: `assets/mock-data/Storyboard.json`

| Constant | Shape | Sample (first item) |
|---|---|---|
| `S0` | 5 × {id, title, dur, desc, bg, chars, objs, cam, tr, prompt, lines, st, ax, board, boardC, dots, night} | {"id":"s1","title":"Introduction","dur":12,"desc":"Alex greets viewers in the office while Mia listens.","bg":"Modern office","chars":["Ale… |
| `ST` | 4 × string | "Dialogue" |
| `TIP` | 3 × tuple[4] | ["No dialogue yet","Not animated yet","No voiceover yet","Not generated yet"] |
| `CAST` | 5 × tuple[5] | ["Alex","#4F7BD8","#E6B48F","50%",52] |
| `POS` | 4 keys: Teacher Kim, Robo Guide, Sophea, Mia |  |
| `LBL` | 1 keys → string: Sophea |  |
| `WHO_C` | 6 keys → string: Alex, Mia, Teacher Kim, Robo Guide, Sophea, Narrator |  |
| `NOTE` | 2 keys → string: Teacher Kim, Robo Guide |  |

## Voice

Source: `prototype/project/Voice.dc.html` · JSON: `assets/mock-data/Voice.json`

| Constant | Shape | Sample (first item) |
|---|---|---|
| `TODAY` | string | "2026-12-11" |
| `SC` | 6 × object | null |
| `CAST` | 6 keys: Alex, Mia, Teacher Kim, Robo Guide, Sophea, Narrator |  |
| `CAST_NAMES` | 6 × string | "Alex" |
| `VOICE0` | 6 keys → string: Alex, Mia, Teacher Kim, Robo Guide, Sophea, Narrator |  |
| `PROF0` | 7 × {id, n, nat, langs, d, eng, c, cloud, cloned} | {"id":"alex","n":"Alex · warm EN","nat":"","langs":["English"],"d":"Warm, clear male developer voice. Friendly, mid pace.","eng":"VoxCPM2",… |
| `EMOS` | 8 × string | "Neutral" |
| `EXPR` | 8 × string | "Neutral" |
| `EMO2EXPR` | 8 keys → string: Neutral, Friendly, Excited, Curious, Calm, Serious, Sad, Surprised |  |
| `SH` | 7 × tuple[5] | ["Closed","Closed/Rest","Rest","M24 41h12","none"] |
| `SHM` | 7 keys: Closed, A/I, E, O, U, M/B/P, F/V |  |
| `LANGS` | 3 × string | "English" |
| `LANGCODE` | 3 keys → string: English, Khmer, Korean |  |
| `STYLE0` | string | "Warm, clear developer explaining to a beginner; smiling voice" |
| `TABS` | 4 × tuple[2] | ["conv","Conversation"] |
| `IC` | 14 keys → string: check, refresh, play, stop, alert, alertc, clock, loader, wave, xc, shield, mic, info, send |  |
| `LINES0` | 11 × tuple[6] | ["Alex","Hi! Today we're learning how Apache Kafka works.",1,0.5,"Friendly","ok"] |
| `MINL` | number | 0.04 |

## Welcome

Source: `prototype/project/Welcome.dc.html` · JSON: `assets/mock-data/Welcome.json`

| Constant | Shape | Sample (first item) |
|---|---|---|
| `PK` | string | "motionstudio.welcome.prefs" |
| `STEPS` | 8 × tuple[4] | ["welcome","Welcome","សូមស្វាគមន៍","환영합니다"] |
| `STEPWORD` | 3 × string | "Step" |
| `LANGS` | 3 × tuple[4] | ["English","English","Inter,sans-serif","en"] |
| `PAL` | 2 keys: Dark, Light |  |
| `MODELS` | 8 × tuple[7] | ["Qwen2.5 7B Instruct","Ollama · language","Plans scenes, writes scripts, powers AI Director","4.7 GB",4813,1,1] |
| `PROV` | 3 × tuple[3] | ["llm","Cloud language model","Long scripts and larger AI Director plans"] |
| `DIRS` | 4 × tuple[4] | ["projDir","w-proj","Projects","D:\\MotionStudio\\Projects"] |
| `PREFS` | 10 × string | "lang" |

## WorkflowBar

Source: `prototype/project/WorkflowBar.dc.html` · JSON: `assets/mock-data/WorkflowBar.json`

| Constant | Shape | Sample (first item) |
|---|---|---|
| `WF` | 9 × tuple[4] | ["Create","Create project","Home.dc.html","Name, format and storage"] |

