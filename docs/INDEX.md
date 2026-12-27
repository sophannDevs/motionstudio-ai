# Documentation index

Entry point to the engineering documentation for MotionStudio AI. It lists every document in `docs/`, the design package documents it relies on, and the IDs used across them.

- **`docs/`** holds engineering documents: assessment, architecture, development process, quality and decisions. They are written during the build and change with it.
- **`design/`** holds the approved v2 design handoff. It is a read-only reference: the prototype must stay byte-identical (`python design/tools/verify/verify_package.py --no-write`). Design decisions are recorded in `design/docs/`, as CLAUDE.md requires.

## 1. Engineering documents

| Document | Purpose | Phase | Status |
|---|---|---|---|
| [PROJECT_INITIALIZATION_REPORT.md](PROJECT_INITIALIZATION_REPORT.md) | Repository and design-baseline check before any work | 2 · Initialization | Committed |
| [02-design/PROTOTYPE_ASSESSMENT.md](02-design/PROTOTYPE_ASSESSMENT.md) | **Start here for the assessment.** Summary, counts and readiness | 3 · Assessment | For owner review |
| [02-design/SCREEN_ASSESSMENT.md](02-design/SCREEN_ASSESSMENT.md) | 16 screens; 134 features classified | 3 · Assessment | For owner review |
| [02-design/COMPONENT_REUSE_MATRIX.md](02-design/COMPONENT_REUSE_MATRIX.md) | 75 components: reuse, refactor, rebuild, remove | 3 · Assessment | For owner review |
| [02-design/DESIGN_GAP_ANALYSIS.md](02-design/DESIGN_GAP_ANALYSIS.md) | Partly fixed findings, discrepancies, new gaps, design questions | 3 · Assessment | For owner review |
| [02-design/PROTOTYPE_VERIFICATION_REPORT.md](02-design/PROTOTYPE_VERIFICATION_REPORT.md) | What was run, the results, confirmed defects, what was not verified | 3 · Assessment | For owner review |
| [03-architecture/SHARED_STATE_ASSESSMENT.md](03-architecture/SHARED_STATE_ASSESSMENT.md) | State today, drift, cross-screen flows, background work, undo | 3 · Assessment | For owner review |
| [03-architecture/TECHNOLOGY_COMPATIBILITY.md](03-architecture/TECHNOLOGY_COMPATIBILITY.md) | 14 candidate technologies classified | 3 · Assessment | For owner review |
| [03-architecture/INITIAL_TECHNICAL_RISKS.md](03-architecture/INITIAL_TECHNICAL_RISKS.md) | Risk register, experiments, blockers | 3 · Assessment; §7 added in 5 | For owner review |
| [05-development/AI_DEVELOPMENT_WORKFLOW.md](05-development/AI_DEVELOPMENT_WORKFLOW.md) | **Start here for AI-assisted work.** Roles, agent collaboration, workflows, rules, Git workflow, cost | 4 · AI environment | For owner review |
| [05-development/AGENT_REGISTRY.md](05-development/AGENT_REGISTRY.md) | Six active agents, the future-agent roadmap, validation record | 4 · AI environment | For owner review |
| [05-development/MCP_CONFIGURATION.md](05-development/MCP_CONFIGURATION.md) | Configured, deferred and rejected MCP connectors, with verified facts | 4 · AI environment | For owner review |
| [05-development/CONTEXT_MANAGEMENT.md](05-development/CONTEXT_MANAGEMENT.md) | Authoritative sources and context retrieval rules | 4 · AI environment | For owner review |
| [05-development/DEVELOPMENT_ENVIRONMENT.md](05-development/DEVELOPMENT_ENVIRONMENT.md) | Tools, versions, Claude Code capabilities, configuration, limitations | 4 · AI environment | For owner review |
| [05-development/PROJECT_STATUS.md](05-development/PROJECT_STATUS.md) | The full history of phases, approvals and open conditions; CLAUDE.md keeps the summary | All phases | Kept up to date with every approval |
| [05-development/harness/HARNESS_ARCHITECTURE.md](05-development/harness/HARNESS_ARCHITECTURE.md) | Development harness: components, what is enforced and what is advisory, verified capabilities | 6 · Harness | For owner review |
| [05-development/harness/TASK_LIFECYCLE.md](05-development/harness/TASK_LIFECYCLE.md) | Eleven task statuses, transitions, completion rules | 6 · Harness | For owner review |
| [05-development/harness/AGENT_ROUTING.md](05-development/harness/AGENT_ROUTING.md) | Which agent for which task, reviewers, disagreements | 6 · Harness | For owner review |
| [05-development/harness/EXECUTION_WORKFLOW.md](05-development/harness/EXECUTION_WORKFLOW.md) | The standard workflow and variations by task type | 6 · Harness | For owner review |
| [05-development/harness/CONTEXT_POLICY.md](05-development/harness/CONTEXT_POLICY.md) | Context loading, source-of-truth order, session continuity | 6 · Harness | For owner review |
| [05-development/harness/QUALITY_GATES.md](05-development/harness/QUALITY_GATES.md) | Gates G1 to G7, statuses, what is active now | 6 · Harness | For owner review |
| [05-development/harness/EVIDENCE_POLICY.md](05-development/harness/EVIDENCE_POLICY.md) | Evidence format, storage and privacy | 6 · Harness | For owner review |
| [05-development/harness/APPROVAL_POLICY.md](05-development/harness/APPROVAL_POLICY.md) | What needs the owner's approval and how it is enforced | 6 · Harness | For owner review |
| [05-development/harness/FAILURE_RECOVERY.md](05-development/harness/FAILURE_RECOVERY.md) | Retry limits and recovery by failure type | 6 · Harness | For owner review |
| [05-development/harness/HARNESS_EVALUATION.md](05-development/harness/HARNESS_EVALUATION.md) | Scenarios, pass criteria and results | 6 · Harness | For owner review |
| [05-development/harness/HARNESS_RUNBOOK.md](05-development/harness/HARNESS_RUNBOOK.md) | **Start here for the harness.** Daily use and the live checklist | 6 · Harness | For owner review |
| [HARNESS_READINESS_REPORT.md](HARNESS_READINESS_REPORT.md) | Phase 6 readiness report | 6 · Harness | For owner review |
| [M0_PRODUCTION_FOUNDATION_REPORT.md](M0_PRODUCTION_FOUNDATION_REPORT.md) | **Phase 9, M0.** Production foundation: what was built, the test and build evidence, the reviews, and the open items | 9 · M0 | Approved by the owner with conditions |
| [M1_PROJECTS_ASSETS_REPORT.md](M1_PROJECTS_ASSETS_REPORT.md) | **Phase 9, M1.** Projects and assets: what was built, the test evidence (including 50 forced kills), the reviews, and the owner decisions needed | 9 · M1 | Ready for the owner's review |
| [M2_SCENE_EDITOR_REPORT.md](M2_SCENE_EDITOR_REPORT.md) | **Phase 9, M2.** Scene editor: the evaluator and PixiJS stage, layers, canvas and inspector, one undo step per gesture; test evidence, reviews and the owner decisions needed | 9 · M2 | Approved by the owner |
| [M3_TIMELINE_ANIMATION_REPORT.md](M3_TIMELINE_ANIMATION_REPORT.md) | **Phase 9, M3.** Timeline and animation: keys and eases, the camera, the timeline, the in/out range and playback; test evidence, reviews and the owner decisions needed | 9 · M3 | Approved by the owner |
| [M4_AUDIO_EXPORT_REPORT.md](M4_AUDIO_EXPORT_REPORT.md) | **Phase 9, M4.** Audio import and playback, audio clips, the task service, MP4 export and the Preview screen; test evidence, reviews and the owner decisions needed | 9 · M4 | Approved by the owner |
| [M6_CHARACTERS_REPORT.md](M6_CHARACTERS_REPORT.md) | **Phase 9, M6.** Cut-out rig evaluation (DEV-032), the reduced Character Studio and character layers in the editor; test evidence, reviews and the owner decisions needed | 9 · M6 | Approved by the owner |
| [M8_MVP_INTEGRATION_REPORT.md](M8_MVP_INTEGRATION_REPORT.md) | **Phase 9, M8.** The fixture pack, shortcuts, palette and menu, settings, presets and Khmer and Korean text, and the MVP_SCOPE §4 scenario test; test evidence, reviews and the owner decisions needed | 9 · M8 | Approved by the owner |
| [RELEASE_TESTING_READINESS_REPORT.md](RELEASE_TESTING_READINESS_REPORT.md) | **Phase 10 readiness check (DEV-170).** Is Phase 9 ready for release testing? Classification NOT READY: the Must features criterion by criterion, test evidence, security, performance, licences, platforms, Git and release dependencies; the work returned to Phase 9 and the owner decisions needed | 10 · readiness check | Approved by the owner |
| [MAINTENANCE_READINESS_REPORT.md](MAINTENANCE_READINESS_REPORT.md) | **Phase 11 final report (Phase 11-lite).** Is the project ready to be maintained? Classification READY WITH CONDITIONS for local use: the baseline, the issue, agent, diagnostics, security, dependency and backup procedures, the workflow exercise (HD-02), evidence, risks, approvals and Phase 12 preparation | 11 · Maintenance | For owner review |
| [09-maintenance/LOCAL_USE_BASELINE.md](09-maintenance/LOCAL_USE_BASELINE.md) | **Phase 11, Stage 11.1.** The local-use baseline (no release exists): version, commit, schema versions, the one DMG and its checksum, the checks run, and what is not verified | 11 · Maintenance | For owner review |
| [09-maintenance/ISSUE_MANAGEMENT.md](09-maintenance/ISSUE_MANAGEMENT.md) | **Phase 11, Stage 11.2.** Issue types, severity and priority, the lifecycle, the standard fix flow, report and resolution templates, and a triage snapshot of the open application issues (DEC-052) | 11 · Maintenance | For owner review |
| [09-maintenance/MAINTENANCE_AGENT_WORKFLOW.md](09-maintenance/MAINTENANCE_AGENT_WORKFLOW.md) | **Phase 11, Stage 11.3.** Which existing agent, skill or gate does each maintenance job; the permission check; four proposed changes; the exercise candidate | 11 · Maintenance | For owner review |
| [09-maintenance/DIAGNOSTICS_GUIDE.md](09-maintenance/DIAGNOSTICS_GUIDE.md) | **Phase 11, Stage 11.4.** What the app logs and reports today, the real log on the owner's Mac (counts only), eight gaps, and a three-step diagnostics proposal that needs approval | 11 · Maintenance | For owner review |
| [09-maintenance/SECURITY_AND_DEPENDENCIES.md](09-maintenance/SECURITY_AND_DEPENDENCIES.md) | **Phase 11, Stage 11.5.** Threats in local use, the dependency inventory, the controls re-read, open security items, the update policy and a 4-week review checklist. No audit was run | 11 · Maintenance | For owner review |
| [09-maintenance/BACKUP_ROLLBACK_COMPATIBILITY.md](09-maintenance/BACKUP_ROLLBACK_COMPATIBILITY.md) | **Phase 11, Stage 11.7.** What is kept and how it is protected, the backup and rollback procedure for local use, compatibility today, the checklist before a format change, and six gaps | 11 · Maintenance | For owner review |
| [MG1_SHELL_NOTIFICATIONS_REPORT.md](MG1_SHELL_NOTIFICATIONS_REPORT.md) | **Phase 9, MG-1.** The MS-02 exit (DEV-061): ROADMAP §3 checked against the task evidence, the checks run, and the conditions carried forward to stage C and MG-2 | 9 · MG-1 | Approved with conditions by the owner, 2026-12-18 |
| [MG2_EXPORT_TASKS_REPORT.md](MG2_EXPORT_TASKS_REPORT.md) | **Phase 9, MG-2.** The MS-01 exit (DEV-051): ROADMAP §3 checked for MS-01 against the DEV-111 and DEV-162 evidence, the checks run, and the conditions carried forward | 9 · MG-2 | Draft, for the owner's decision |
| [P12_SLICE1_REPORT.md](P12_SLICE1_REPORT.md) | **Phase 12, slice 1 (DEV-180 to DEV-183).** The closing report: what was built, criteria against evidence, the checks re-run, what was not verified, and the decisions for the owner | 12 · Slice 1 | Draft, for the owner's review |
| [P12_SLICE2_REPORT.md](P12_SLICE2_REPORT.md) | **Phase 12, slice 2 (DEV-184 to DEV-186).** The closing report: what was built, criteria against evidence, the checks re-run, what was not verified, and the decisions for the owner | 12 · Slice 2 | Draft, for the owner's review |
| [P12_SLICE3_REPORT.md](P12_SLICE3_REPORT.md) | **Phase 12, slice 3 (DEV-187 to DEV-189).** The closing report on the value graph (ANIM-11): what was built, criteria against evidence, the checks re-run, what was not verified, and the decisions for the owner | 12 · Slice 3 | Draft, for the owner's review |
| [P12_SLICE4_REPORT.md](P12_SLICE4_REPORT.md) | **Phase 12, slice 4 (DEV-192, DEV-193).** The closing report on the three more presets (ANIM-12) and ripple delete and close gap (TIME-09): what was built, criteria against evidence, the checks re-run, what was not verified, and the decisions for the owner | 12 · Slice 4 | Draft, for the owner's review |
| [P12_SLICE5_REPORT.md](P12_SLICE5_REPORT.md) | **Phase 12, slice 5 (DEV-194 to DEV-196) and the closure of Phase 12.** Ripple trim (TIME-10), the track filter (TIME-11), housekeeping, the checks re-run, the open checks, and the outcome of each P12 item | 12 · Slice 5 | Draft, for the owner's review; Phase 12 closed |
| [P13_SLICE1_REPORT.md](P13_SLICE1_REPORT.md) | **Phase 13, slice 1 (DEV-200 to DEV-203).** The closing report on script to animation with fixed rules: what was built, criteria against evidence, the test and real Khmer runs, the open checks, and the decisions for the owner | 13 · Slice 1 | Slice 1 closed by the owner, 2026-12-23 |
| [P14_SLICE1_REPORT.md](P14_SLICE1_REPORT.md) | **Phase 14, slice 1 (DEV-210 to DEV-214).** The report on cutting one drawing into a moving character: what was built, criteria against evidence, the automated run, and the owner's run (not done) | 14 · Slice 1 | Slice 1 closed by the owner, 2026-12-24, without the owner's run |
| [P15_SLICE1_REPORT.md](P15_SLICE1_REPORT.md) | **Phase 15, slice 1 (DEV-220 to DEV-223).** The report on mouths that follow the sound and English lines: what was built, criteria against evidence, and the three results (tones, real speech, the owner's two videos) | 15 · Slice 1 | Draft; three runs on the owner's Mac not done |
| [05-development/tasks/P13_M0_PLAN.md](05-development/tasks/P13_M0_PLAN.md) | **Phase 13, Milestone 13.0.** The AI Director audit and architecture proposal: what exists for script-to-animation, the proposed first slice, experiments and the decisions needed | 13 · AI Director | Draft, for the owner's review |
| [05-development/tasks/P13_SLICE1_PLAN.md](05-development/tasks/P13_SLICE1_PLAN.md) | **Phase 13, slice 1 (DEV-200 to DEV-203).** Script to animation with fixed rules: tasks, staging rules, proposed feature rows and approvals | 13 · AI Director | Approved by the owner, 2026-12-22 |
| [05-development/tasks/P13_DEV202_UI_PROPOSAL.md](05-development/tasks/P13_DEV202_UI_PROPOSAL.md) | **Phase 13, DEV-202.** The reduced, rule-based AI Studio screen and its differences from the approved design | 13 · AI Director | Approved by the owner, 2026-12-22 |
| [05-development/tasks/P14_M0_PLAN.md](05-development/tasks/P14_M0_PLAN.md) | **Phase 14, Milestone 14.0.** The character engine audit and architecture proposal: what exists, the first slice, model candidates, experiments and risks | 14 · Characters | Approved by the owner, 2026-12-23 |
| [05-development/tasks/P14_SLICE1_PLAN.md](05-development/tasks/P14_SLICE1_PLAN.md) | **Phase 14, slice 1 (DEV-210 to DEV-214).** One drawing to a waving, talking character, cut by hand: tasks, criteria and approvals | 14 · Characters | Approved by the owner, 2026-12-23 |
| [05-development/tasks/P14_CUT_OUT_UI_PROPOSAL.md](05-development/tasks/P14_CUT_OUT_UI_PROPOSAL.md) | **Phase 14, slice 1.** The Cut out tab, gestures and character packages, and their differences from the approved design | 14 · Characters | Approved by the owner, 2026-12-23 |
| [05-development/tasks/P15_M0_PLAN.md](05-development/tasks/P15_M0_PLAN.md) | **Phase 15, Milestone 15.0.** The voice and lip sync audit and architecture proposal: what exists, Khmer and English limits, the first slice, tools, experiments and risks | 15 · Voice | §13 approved by the owner 2026-12-24 |
| [05-development/tasks/P15_SLICE1_PLAN.md](05-development/tasks/P15_SLICE1_PLAN.md) | **Phase 15, slice 1 (15.A).** Plan: mouths follow the sound, and English lines handled as English (DEV-220 to DEV-223, LIP-03, VOICE-09) | 15 · Voice | Approved by the owner, 2026-12-24; DEV-220 to DEV-222 completed |
| [05-development/tasks/P15_MOUTH_UI_PROPOSAL.md](05-development/tasks/P15_MOUTH_UI_PROPOSAL.md) | **Phase 15, slice 1.** Screen proposal: a Mouth section for a voice clip, and the AI Studio messages (DD-34) | 15 · Voice | Approved by the owner, 2026-12-24 |
| [05-development/tasks/P16_M0_PLAN.md](05-development/tasks/P16_M0_PLAN.md) | **Shots plan, kept for later (first proposed as Phase 16).** Analysis of a reference video (movement, camera, sound), what the app can already do, gaps, architecture and roadmap | 16 · Video style | Parked by the owner, 2026-12-25 |
| [05-development/tasks/P16_SLICE1_PLAN.md](05-development/tasks/P16_SLICE1_PLAN.md) | **Phase 16, slice 1.** Plan: templates you can save, use and share, and one caption style; no AI model (DEV-230 to DEV-235) | 16 · Templates | Approved by the owner, 2026-12-25; DEV-230 and DEV-231 built, not yet approved; the others paused |
| [05-development/tasks/P16_TEMPLATES_UI_PROPOSAL.md](05-development/tasks/P16_TEMPLATES_UI_PROPOSAL.md) | **Phase 16, slice 1.** Screen proposal: the Templates tab, Save as a template, New project from a template, caption style, and their differences from the approved design (DD-35) | 16 · Templates | Approved by the owner, 2026-12-25 |
| [05-development/tasks/P16A_SLICE1_PLAN.md](05-development/tasks/P16A_SLICE1_PLAN.md) | **Phase 16A, step 1.** Plan: bring in AI-made pictures (drop, folders, copies), sort them into a character, clear plain backgrounds, and a character library; no AI model (DEV-240 to DEV-244) | 16A · Storytelling | Approved by the owner, 2026-12-25; no task started |
| [05-development/tasks/P16A_IMPORT_UI_PROPOSAL.md](05-development/tasks/P16A_IMPORT_UI_PROPOSAL.md) | **Phase 16A, step 1.** Screen proposal: the Library's drop area and filters, the Sort and Clear dialogs, the character library, and their differences from the approved design (DD-36) | 16A · Storytelling | Approved by the owner, 2026-12-25 |
| [05-development/tasks/P16B_PLAN.md](05-development/tasks/P16B_PLAN.md) | **Phase 16B, Gate A.** Audit and plan for making real videos with the app: what works, what is missing, test projects, gates and decisions (DEV-250 to DEV-253) | 16B · Production | Approved by the owner, 2026-12-25; DEV-250 in progress |
| [05-development/tasks/P16B_PRODUCTION_PACK.md](05-development/tasks/P16B_PRODUCTION_PACK.md) | **Phase 16B, Gate B draft.** Stories, picture list, prompts for any AI image tool, and shot lists for Projects 01 and 02 | 16B · Production | Approved by the owner, 2026-12-25, except the Khmer, which needs the owner's correction |
| [05-development/tasks/P16C_PLAN.md](05-development/tasks/P16C_PLAN.md) | **Phase 16C, Gate A.** Audit and plan for better animation and easier editing: missing evidence, six confirmed defects, limits by area, and a provisional task list (DEV-260 to DEV-266) | 16C · Quality | Approved by the owner, 2026-12-25; waits for Projects 01 and 02, except DEV-254 and DEV-262 |
| [05-development/tasks/P16C_ACTING_MOVES_PLAN.md](05-development/tasks/P16C_ACTING_MOVES_PLAN.md) | **Phase 16C, acting moves.** Plan for blink, breathe, lowering the arm and walking: the provisional DEV-262, and DEV-267 (walk with legs) to decide later | 16C · Quality | Approved by the owner, 2026-12-25; DEV-262 waits for Project 01 and 16A step 1; DEV-267 not approved |
| [05-development/tasks/P16C_ACTING_MOVES_UI_PROPOSAL.md](05-development/tasks/P16C_ACTING_MOVES_UI_PROPOSAL.md) | **Phase 16C, acting moves.** Screen proposal: the moves in the editor's Gestures section (DD-37) | 16C · Quality | Approved by the owner, 2026-12-25 |
| [05-development/tasks/BUILD_FROM_PLAN_PLAN.md](05-development/tasks/BUILD_FROM_PLAN_PLAN.md) | **Prompt to animation, step 1.** Plan for building a whole animation from a checked story plan, with no AI model (DEV-280 to DEV-283) | After Project 02 | Approved by the owner, 2026-12-25, with revision 2 (effects); DEV-280 in progress |
| [05-development/tasks/BUILD_FROM_PLAN_UI_PROPOSAL.md](05-development/tasks/BUILD_FROM_PLAN_UI_PROPOSAL.md) | **Prompt to animation, step 1.** Screen proposal: story plans in AI Studio's four steps (DD-38) | After Project 02 | Approved by the owner, 2026-12-25; the box for a pasted plan is replaced by DD-39 |
| [05-development/tasks/PROMPT_TO_ANIMATION_PLAN.md](05-development/tasks/PROMPT_TO_ANIMATION_PLAN.md) | **Type a prompt, get an animation, with no language model.** Plan for a rule-based prompt reader, weather and one simple screen, on top of Build from a plan (DEV-284 to DEV-287) | Now | Approved by the owner, 2026-12-25; DEV-280 and DEV-284 in progress |
| [05-development/tasks/PAPER_PUPPET_PLAN.md](05-development/tasks/PAPER_PUPPET_PLAN.md) | **A second style for prompt animations.** Plan for the timing, movement and words of the reference video, as a choice beside today's (DEV-288) | Prompt to animation | Approved by the owner, 2026-12-26; built and approved |
| [05-development/tasks/PAPER_PUPPET_UI_PROPOSAL.md](05-development/tasks/PAPER_PUPPET_UI_PROPOSAL.md) | **A second style for prompt animations.** Screen proposal: the list "Style" and "Narrator's words" on the Animation prompt screen (DD-40) | Prompt to animation | Approved by the owner, 2026-12-26; built and approved |
| [05-development/tasks/P16D_PLAN.md](05-development/tasks/P16D_PLAN.md) | **Phase 16D, Gate A.** Audit and plan for speed, stability, long videos and Windows: measurements, six defects, targets, and a provisional task list (DEV-270 to DEV-279) | 16D · Performance | Approved by the owner, 2026-12-25; only DEV-270 started; the rest waits for Project 02 and Phase 16C |
| [05-development/production/README.md](05-development/production/README.md) | **Phase 16B.** How test videos are recorded, checked and scored | 16B · Production | In use |
| [05-development/production/project-01.md](05-development/production/project-01.md) | **Phase 16B, Project 01.** Step-by-step guide for the owner's first real video on the Mac, and its empty record | 16B · Production | Not started |
| [05-development/production/reference-video.md](05-development/production/reference-video.md) | **Paper puppet reference video.** Analysis of the first reference video scene by scene, what the app can do today, the gaps, and a proposed order of improvements | 16B · Production | Style chosen by the owner, 2026-12-25; the improvements are for owner review |
| [05-development/production/paper-puppet-pack.md](05-development/production/paper-puppet-pack.md) | **Paper puppet pack.** Character guide, prompts for any AI image tool, and a 45-second proof of concept with shot list, positions and dry run | 16B · Production | Draft, for owner review |
| [05-development/production/reference-video-2.md](05-development/production/reference-video-2.md) | **Storybook reference video.** Analysis of a second reference video, what the app can do today module by module, the gaps, and a proposed order of improvements | 16B · Production | For owner review |
| [05-development/production/prompt-to-animation-assessment.md](05-development/production/prompt-to-animation-assessment.md) | **From a prompt to a finished video.** What the app automates today, a trial of the missing parts outside the app, the automation matrix, and the proposed order of work | 16B · Production | For owner review |
| [05-development/production/storybook-pack.md](05-development/production/storybook-pack.md) | **Storybook pack.** Character guide, prompts for any AI image tool, and a 45-second proof of concept with shot list and timeline | 16B · Production | Draft, for owner review |
| [05-development/production/fantasy-video-assessment.md](05-development/production/fantasy-video-assessment.md) | **Cinematic fantasy videos from pictures and prompts.** Effects measured in the reference video, nine example prompts tried, a throne-room scene built in memory, the capability matrix, and proposals F1 to F5 | 16B · Production | For owner review |
| [05-development/production/throne-room-pack.md](05-development/production/throne-room-pack.md) | **Throne room pack.** Master prompt for scripts, Character Bibles, prompts for characters, places and effects, file names, and the 32-second test scene with its plan | 16B · Production | Draft, for owner review |
| [ARCHITECTURE_READINESS_REPORT.md](ARCHITECTURE_READINESS_REPORT.md) | **Start here for Phase 9.** Phase 8 architecture readiness and approval package | 8 · Architecture | For owner review |
| [POC_READINESS_REPORT.md](POC_READINESS_REPORT.md) | Phase 7 proof-of-concept readiness: READY WITH CONDITIONS | 7 · PoC | For owner review |
| [06-quality/AI_DEVELOPMENT_SECURITY.md](06-quality/AI_DEVELOPMENT_SECURITY.md) | Agent permissions, permission rules, credentials, approvals, security findings | 4 · AI environment | For owner review |
| [08-decisions/DECISION_LOG.md](08-decisions/DECISION_LOG.md) | Engineering decisions DEC-001 to DEC-062, all PROPOSED | 2–5, ongoing | For owner review |
| [01-product/PRODUCT_VISION.md](01-product/PRODUCT_VISION.md) | **Start here for the product.** Purpose, users, principles, boundaries, success metrics | 5 · Documentation | Draft |
| [01-product/PRD.md](01-product/PRD.md) | Personas, requirement-to-tier mapping, FR and NFR items, requirement conflicts (RA) | 5 · Documentation | Draft |
| [01-product/FEATURES.md](01-product/FEATURES.md) | 87 features with tiers, screen features and acceptance criteria | 5 · Documentation | Draft |
| [01-product/USER_STORIES.md](01-product/USER_STORIES.md) | 47 user stories with acceptance criteria | 5 · Documentation | Draft |
| [01-product/USER_FLOWS.md](01-product/USER_FLOWS.md) | Production user flows UF-01 to UF-14, with error paths | 5 · Documentation | Draft |
| [01-product/MVP_SCOPE.md](01-product/MVP_SCOPE.md) | MVP tiers, criteria outside the MVP, end-to-end scenario, gates, scope risks, product questions | 5 · Documentation | Draft; tiers decided by the owner |
| [02-design/UI_UX_DESIGN.md](02-design/UI_UX_DESIGN.md) | Screens in the MVP, route catalogue, desktop layout, shared states | 5 · Documentation | Draft |
| [02-design/DESIGN_SYSTEM.md](02-design/DESIGN_SYSTEM.md) | Production extensions to the design system; accessibility target | 5 · Documentation | Draft |
| [02-design/SCREEN_SPECIFICATIONS.md](02-design/SCREEN_SPECIFICATIONS.md) | Production specification of each screen | 5 · Documentation | Draft |
| [02-design/INTERACTION_SPEC.md](02-design/INTERACTION_SPEC.md) | Production interaction rules and resolution of the partly fixed findings | 5 · Documentation | Draft |
| [03-architecture/TECH_STACK.md](03-architecture/TECH_STACK.md) | Technology stack with versions, licences and experiments | 5 · Documentation | Proposed |
| [03-architecture/ARCHITECTURE.md](03-architecture/ARCHITECTURE.md) | Architecture views and diagrams | 5 · Documentation | Proposed |
| [03-architecture/PROJECT_SCHEMA.md](03-architecture/PROJECT_SCHEMA.md) | Project file schema | 5 · Documentation | Proposed |
| [03-architecture/DATABASE_SCHEMA.md](03-architecture/DATABASE_SCHEMA.md) | App data stores (no database in the MVP) and the atomic-write protocol | 5 · Documentation | Proposed |
| [03-architecture/API_SPEC.md](03-architecture/API_SPEC.md) | Internal APIs and the sidecar contract | 5 · Documentation | Proposed |
| [03-architecture/IPC_SPEC.md](03-architecture/IPC_SPEC.md) | Renderer-to-main IPC channels | 5 · Documentation | Proposed |
| [04-engines/ANIMATION_ENGINE.md](04-engines/ANIMATION_ENGINE.md) | Animation engine | 5 · Documentation | Proposed |
| [04-engines/TIMELINE_ENGINE.md](04-engines/TIMELINE_ENGINE.md) | Timeline engine | 5 · Documentation | Proposed |
| [04-engines/CHARACTER_ENGINE.md](04-engines/CHARACTER_ENGINE.md) | Character engine | 5 · Documentation | Proposed |
| [04-engines/ASSET_ENGINE.md](04-engines/ASSET_ENGINE.md) | Asset engine | 5 · Documentation | Proposed |
| [04-engines/AUDIO_ENGINE.md](04-engines/AUDIO_ENGINE.md) | Audio engine | 5 · Documentation | Proposed |
| [04-engines/EXPORT_ENGINE.md](04-engines/EXPORT_ENGINE.md) | Export engine | 5 · Documentation | Proposed |
| [04-engines/AI_ENGINE.md](04-engines/AI_ENGINE.md) | AI engine | 5 · Documentation | Proposed |
| [04-engines/AI_DIRECTOR_HARNESS.md](04-engines/AI_DIRECTOR_HARNESS.md) | Preliminary AI Director harness controls (Harness B) | 6 · Harness | Proposed |
| [04-engines/MODEL_MANAGEMENT.md](04-engines/MODEL_MANAGEMENT.md) | Model management | 5 · Documentation | Proposed |
| [05-development/CODING_STANDARDS.md](05-development/CODING_STANDARDS.md) | Coding standards for the production code | 5 · Documentation | Proposed |
| [05-development/ROADMAP.md](05-development/ROADMAP.md) | Phases and milestones | 5 · Documentation | Proposed |
| [05-development/TASKS.md](05-development/TASKS.md) | Development tasks and critical path | 5 · Documentation | Proposed |
| [05-development/POC_PLAN.md](05-development/POC_PLAN.md) | Proof-of-concept experiments and gates | 5 · Documentation | Proposed |
| [05-development/VOICE_SETUP.md](05-development/VOICE_SETUP.md) | Khmer voiceover with VoxCPM2: setup, configuration, use, troubleshooting (DEC-039) | 9 · M1 deviation | For owner review |
| [05-development/DEPENDENCIES.md](05-development/DEPENDENCIES.md) | Planned dependencies and approvals | 5 · Documentation | Proposed |
| [05-development/EXPERIMENT_REUSE_PLAN.md](05-development/EXPERIMENT_REUSE_PLAN.md) | What production may take from the Phase 7 experiments (DEC-038) | 8 · Architecture | Proposed |
| [05-development/poc/ENVIRONMENT_ASSESSMENT.md](05-development/poc/ENVIRONMENT_ASSESSMENT.md) | Phase 7 machine readings and classification | 7 · PoC | Proposed |
| [05-development/poc/POC_EXECUTION_PLAN.md](05-development/poc/POC_EXECUTION_PLAN.md) | Phase 7 waves, approvals and owner decisions | 7 · PoC | Proposed |
| [05-development/poc/EXPERIMENT_REGISTRY.md](05-development/poc/EXPERIMENT_REGISTRY.md) | Phase 7 experiment statuses and evidence | 7 · PoC | Proposed |
| [05-development/poc/EXPERIMENT_RESULTS.md](05-development/poc/EXPERIMENT_RESULTS.md) | Phase 7 hypothesis, related IDs and recommended decision per experiment | 7 · PoC | Proposed |
| [05-development/poc/P12_MEASUREMENT_BASELINE.md](05-development/poc/P12_MEASUREMENT_BASELINE.md) | **Phase 12, DEV-180.** Evaluator cost on one fixed scene on the owner's Mac, from a repeatable window-free harness; not a hardware tier | 12 · PoC | Tested; for owner review |
| [05-development/poc/BENCHMARK_RESULTS.md](05-development/poc/BENCHMARK_RESULTS.md) | Phase 7 measured numbers by metric, cited to the results files | 7 · PoC | Proposed |
| [05-development/poc/HARDWARE_COMPATIBILITY.md](05-development/poc/HARDWARE_COMPATIBILITY.md) | What ran on which hardware; memory per workload; tiers BLOCKED | 7 · PoC | Proposed |
| [05-development/poc/AI_MODEL_EVALUATION.md](05-development/poc/AI_MODEL_EVALUATION.md) | Every local AI model run in Phase 7 and its result | 7 · PoC | Proposed |
| [05-development/poc/VOICE_QUALITY_EVALUATION.md](05-development/poc/VOICE_QUALITY_EVALUATION.md) | Voice technical results; listening NOT_RUN | 7 · PoC | Proposed |
| [05-development/poc/RENDERING_EVALUATION.md](05-development/poc/RENDERING_EVALUATION.md) | Evaluation, rendering, parity, transport and encoding results | 7 · PoC | Proposed |
| [05-development/poc/INTEGRATION_DEMO_REPORT.md](05-development/poc/INTEGRATION_DEMO_REPORT.md) | Stage G end-to-end demonstration: what was and was not integrated | 7 · PoC | Proposed |
| [05-development/poc/TECHNOLOGY_DECISION_MATRIX.md](05-development/poc/TECHNOLOGY_DECISION_MATRIX.md) | Phase 7 recommendation per candidate technology (proposal for Phase 8) | 7 · PoC | Proposed |
| [05-development/poc/POC_LIMITATIONS.md](05-development/poc/POC_LIMITATIONS.md) | Limits of the PoC evidence and Phase 8 findings PF-01 to PF-16 | 7 · PoC | Proposed |
| [06-quality/TEST_PLAN.md](06-quality/TEST_PLAN.md) | Test plan | 5 · Documentation | Proposed |
| [06-quality/ACCEPTANCE_CRITERIA.md](06-quality/ACCEPTANCE_CRITERIA.md) | Acceptance criteria and their tests | 5 · Documentation | Proposed |
| [06-quality/PERFORMANCE.md](06-quality/PERFORMANCE.md) | Performance targets per hardware tier | 5 · Documentation | Proposed |
| [06-quality/SECURITY.md](06-quality/SECURITY.md) | Application security requirements | 5 · Documentation | Proposed |
| [06-quality/LICENSES.md](06-quality/LICENSES.md) | Licences of components, models, fonts and codecs | 5 · Documentation | Proposed |
| [06-quality/TRACEABILITY_MATRIX.md](06-quality/TRACEABILITY_MATRIX.md) | Requirements to tests | 5 · Documentation | Proposed |
| [07-operations/RELEASE_PROCESS.md](07-operations/RELEASE_PROCESS.md) | Versioning, release stages and checklist | 5 · Documentation | Proposed |
| [07-operations/DEPLOYMENT.md](07-operations/DEPLOYMENT.md) | Packaging, installation and updates | 5 · Documentation | Proposed |
| [07-operations/TROUBLESHOOTING.md](07-operations/TROUBLESHOOTING.md) | Planned diagnostics and symptoms | 5 · Documentation | Draft (planned behaviour) |
| [07-operations/USER_GUIDE.md](07-operations/USER_GUIDE.md) | User guide outline; nothing is available yet | 5 · Documentation | Outline |
| [08-decisions/CHANGELOG.md](08-decisions/CHANGELOG.md) | Changes by phase | 5 · Documentation | Draft |
| [08-decisions/KNOWN_ISSUES.md](08-decisions/KNOWN_ISSUES.md) | Known issues KI-01 to KI-16 (documentation and planning; no code exists) | 5 · Documentation | Draft |
| [DOCUMENTATION_READINESS_REPORT.md](DOCUMENTATION_READINESS_REPORT.md) | **Start here for Phase 6.** Phase 5 readiness: verdict, checklist with evidence, open items | 5 · Documentation | For owner review |

### Folders

| Folder | Contents |
|---|---|
| `docs/` (root) | Index and phase reports |
| `docs/01-product/` | Product: vision, requirements, features, stories, flows, MVP scope |
| `docs/02-design/` | Assessment of the approved design and prototype; production UI and UX specifications |
| `docs/03-architecture/` | Architecture inputs (state, technology, risks) and the proposed architecture. It stays PROPOSED until the experiments and the owner validate it |
| `docs/04-engines/` | Engine designs: animation, timeline, characters, assets, audio, export, AI, model management |
| `docs/05-development/` | How the project is developed: AI workflow, agents, MCP, context, environment, standards, roadmap, tasks, proof of concept |
| `docs/06-quality/` | Quality and security: AI development security, test plan, acceptance criteria, performance, security, licences, traceability |
| `docs/07-operations/` | Release, deployment, troubleshooting, user guide |
| `docs/08-decisions/` | The decision log, the changelog, known issues |
| `docs/09-maintenance/` | Maintenance after Phase 9: the local-use baseline, issue management, the maintenance agent workflow, diagnostics, security and dependencies, and backup and rollback (Phase 11-lite); the final report is `MAINTENANCE_READINESS_REPORT.md` at the top level |

Other numbers are kept free for later phases. A folder is created when it gets its first document.

### AI development configuration (outside `docs/`)

| Path | Contents | Documented in |
|---|---|---|
| [CLAUDE.md](../CLAUDE.md) | Project instructions loaded by every Claude Code session | AI_DEVELOPMENT_WORKFLOW |
| `.claude/agents/` | Six advisory agent definitions | AGENT_REGISTRY |
| `.claude/skills/` | `team-review`, `tech-research`, `doc-update`, `task-plan`, `task-complete`, `session-handoff`, `docs-consistency` | AI_DEVELOPMENT_WORKFLOW §6 |
| `.claude/rules/` | Path-scoped rules: design baseline, documentation, AI configuration | AI_DEVELOPMENT_WORKFLOW §6.3 |
| `.claude/settings.json` | Shared permission rules and the shell guard hook | AI_DEVELOPMENT_SECURITY §3 |
| `.mcp.json` | Project MCP servers (Context7) | MCP_CONFIGURATION |
| `tools/docs/check_docs.py` | Docs check: links, anchors, private paths, email addresses, secret-like strings | DEVELOPMENT_ENVIRONMENT §6 |
| `scripts/harness/` | Validation scripts, the shell guard hook (`hooks/guard-bash.js`) | HARNESS_RUNBOOK §2 |
| `tests/harness/` | Unit tests for the scripts and the hook | HARNESS_EVALUATION |
| `templates/` | Task, experiment, plan, review, test, completion, handoff and blocker templates | TASK_LIFECYCLE §4 |
| `docs/05-development/tasks/`, `evidence/` | Active task records and handoffs; evidence JSON (not listed in this index) | EVIDENCE_POLICY |
| `.github/workflows/harness.yml` | Optional pull-request checks (not yet run) | HARNESS_RUNBOOK §7 |

**Path choice for the assessment.** The owner asked for the assessment in `docs/03-assessment`. The Phase 3 brief named `docs/02-design/` and `docs/03-architecture/` for the individual documents, and in this numbering `03` means architecture. The documents follow the brief. If you prefer one assessment folder, `git mv` can move them, and the relative links between them would need updating.

## 2. Design package (read-only reference)

| Document | Use |
|---|---|
| [design/docs/DESIGN_HANDOFF.md](../design/docs/DESIGN_HANDOFF.md) | Start of the design handoff |
| [design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md](../design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md) | REQ-01 to REQ-12 with acceptance criteria |
| [design/docs/PROTOTYPE_LIMITATIONS.md](../design/docs/PROTOTYPE_LIMITATIONS.md) | What the prototype simulates |
| [design/docs/SCREEN_INVENTORY.md](../design/docs/SCREEN_INVENTORY.md) | Per-screen reference |
| [design/docs/COMPONENT_INVENTORY.md](../design/docs/COMPONENT_INVENTORY.md) | Components to build |
| [design/docs/INTERACTION_SPEC.md](../design/docs/INTERACTION_SPEC.md) | Behaviour specification |
| [design/docs/DESIGN_SYSTEM.md](../design/docs/DESIGN_SYSTEM.md) | Visual system |
| [design/docs/MOCK_DATA_SPEC.md](../design/docs/MOCK_DATA_SPEC.md) | Data model (§4) and demo data |
| [design/docs/AUDIT_REPORT.md](../design/docs/AUDIT_REPORT.md) | Audit findings (generated; never edit by hand) |
| [design/docs/DESIGN_DECISIONS.md](../design/docs/DESIGN_DECISIONS.md) | The owner's design decisions (DD-xx) |

## 3. IDs used across documents

| Prefix | Meaning | Defined in |
|---|---|---|
| REQ-xx | Production requirement | PRODUCTION_HANDOFF_REQUIREMENTS |
| E, S, C, X + number | Audit finding | AUDIT_REPORT |
| H01–H21 | Handoff discrepancy | AUDIT_REPORT; `design/audit/handoff-discrepancies.txt` |
| INIT-xx, R-xx | Initialization finding, initialization risk | PROJECT_INITIALIZATION_REPORT |
| DEC-xxx | Engineering decision | DECISION_LOG |
| PA-xx | New finding from the prototype assessment | PROTOTYPE_ASSESSMENT §12 |
| V-xx | Verification check | PROTOTYPE_VERIFICATION_REPORT |
| MAIN-, EXP-, MOD-, VOI-, NAV- + number | Behaviour scenario | PROTOTYPE_VERIFICATION_REPORT §7 |
| CD-xx | Confirmed defect | PROTOTYPE_VERIFICATION_REPORT §11 |
| NV-xx | Behaviour not verified | PROTOTYPE_VERIFICATION_REPORT §12 |
| SCR-xx, F-xxx-xx | Screen, screen feature | SCREEN_ASSESSMENT |
| CMP-xx | Component | COMPONENT_REUSE_MATRIX |
| DG-xx, DQ-xx | Documentation gap, design question for the owner | DESIGN_GAP_ANALYSIS |
| T-xx | Technology | TECHNOLOGY_COMPATIBILITY |
| TR-xx, TE-xx, B-xx | Technical risk, experiment, blocker | INITIAL_TECHNICAL_RISKS |
| SEC-xx | Finding from a security review of the AI development setup | AI_DEVELOPMENT_SECURITY §9 |
| DD-xx | Owner design decision | `design/docs/DESIGN_DECISIONS.md` |
| PER-xx, FR-xx, NFR-xx, RA-xx | Persona, functional requirement beyond REQ-xx, non-functional requirement, requirements-analysis item | PRD |
| PROJ, ASSET, CHAR, ANIM, TIME, AUDIO, VOICE, LIP, AI, STORY, SUB, CAM, FX, EXPORT, MODEL, TASK, SYS + -nn | Product feature (EXPORT-, because EXP- names scenarios) | FEATURES |
| US-xx | User story | USER_STORIES |
| UF-xx | Production user flow | USER_FLOWS (`docs/01-product/`) |
| MR-xx, PQ-xx | MVP scope risk, product question for the owner | MVP_SCOPE §6, §7 (PQ-01 to PQ-06 in PRODUCT_VISION and RELEASE_PROCESS) |
| ARC-xx | Architecture module | ARCHITECTURE |
| AA-xx | Architecture assumption to validate in Phase 7 | ARCHITECTURE §14 |
| IPC-xx | IPC channel or event | IPC_SPEC |
| API-xx | Main-process service, sidecar method or tool contract | API_SPEC |
| MS-xx, DEV-xxx | Milestone, development task | ROADMAP, TASKS |
| TC-xxx, PERF-xx, WL-xx | Test case, performance test, performance workload | TEST_PLAN, PERFORMANCE |
| SR-xx, LIC-xx | Application security requirement, licence obligation | SECURITY, LICENSES |
| KI-xx | Known issue | KNOWN_ISSUES |
| HD-xx | Harness demonstration task (not in TASKS) | `docs/05-development/tasks/` |
| PF-xx | Phase 7 PoC finding for Phase 8 | `docs/05-development/poc/POC_LIMITATIONS.md` |
| G1 to G7 | Quality gate | QUALITY_GATES |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created with the prototype assessment |
| 2026-12-11 | Phase 4: added the five `05-development` documents and AI_DEVELOPMENT_SECURITY; new folders 05 and 06; the AI configuration table; the SEC-xx prefix; decision log now DEC-001 to DEC-012 |
| 2026-12-11 | Phase 5: product, design, architecture, engine, development, quality and operations documents added (26 as placeholders until written); new folders 01, 04 and 07; new ID prefixes; DESIGN_DECISIONS in the design package table |
| 2026-12-11 | Phase 5, Stage E: DATABASE_SCHEMA added; TECH_STACK, ARCHITECTURE, PROJECT_SCHEMA, API_SPEC and IPC_SPEC marked Proposed; IPC-xx and API-xx prefixes |
| 2026-12-11 | Phase 5, Stage F: the eight engine documents marked Proposed |
| 2026-12-11 | Phase 5, Stage G: POC_PLAN, ROADMAP, TASKS and DEPENDENCIES marked Proposed; INITIAL_TECHNICAL_RISKS gains §7; MS-xx and DEV-xxx no longer planned; the AA-xx prefix (in use since Stage E) registered |
| 2026-12-11 | Phase 5, Stage H: TEST_PLAN, ACCEPTANCE_CRITERIA, PERFORMANCE, SECURITY, LICENSES, TRACEABILITY_MATRIX and DEPLOYMENT marked Proposed; TC-xxx, PERF-xx, SR-xx and LIC-xx no longer planned; WL-xx added; KI-xx split out, still planned |
| 2026-12-11 | Phase 5, Stage J: KNOWN_ISSUES and DOCUMENTATION_READINESS_REPORT written; decision log now DEC-001 to DEC-030; KI-xx no longer planned |
| 2026-12-12 | Phase 6: eleven harness documents, AI_DIRECTOR_HARNESS and HARNESS_READINESS_REPORT added; harness configuration rows; HD-xx and G1 to G7 prefixes; decision log now DEC-001 to DEC-031 |
| 2026-12-12 | Phase 7, Stage A: ENVIRONMENT_ASSESSMENT and POC_EXECUTION_PLAN added |
| 2026-12-12 | Phase 7: EXPERIMENT_REGISTRY added |
| 2026-12-12 | Phase 7, Stage I: nine poc documents and POC_READINESS_REPORT added; PF-xx prefix |
| 2026-12-12 | Phase 8: ARCHITECTURE_READINESS_REPORT and EXPERIMENT_REUSE_PLAN added |
| 2026-12-12 | M0 (Phase 9): M0_PRODUCTION_FOUNDATION_REPORT added |
| 2026-12-12 | M0 report status: approved by the owner with conditions |
| 2026-12-12 | M1 (Phase 9): M1_PROJECTS_ASSETS_REPORT added |
| 2026-12-13 | M2 (Phase 9): M2_SCENE_EDITOR_REPORT added |
| 2026-12-13 | M2 report status: approved by the owner |
| 2026-12-13 | M3 (Phase 9): M3_TIMELINE_ANIMATION_REPORT added |
| 2026-12-13 | M4 (Phase 9): M4_AUDIO_EXPORT_REPORT added |
| 2026-12-13 | M4 report status: approved by the owner |
| 2026-12-13 | M3 report status: approved by the owner |
| 2026-12-13 | M6 (Phase 9): M6_CHARACTERS_REPORT added |
| 2026-12-14 | M6 report status: approved by the owner |
| 2026-12-16 | M8 (Phase 9): M8_MVP_INTEGRATION_REPORT added as a draft |
| 2026-12-16 | M8 report status: approved by the owner |
| 2026-12-16 | Phase 10 readiness check (DEV-170): RELEASE_TESTING_READINESS_REPORT added as a draft |
| 2026-12-16 | Readiness report status: approved by the owner |
| 2026-12-17 | MG-1 (Phase 9): MG1_SHELL_NOTIFICATIONS_REPORT added for the owner's approval (DEV-061) |
| 2026-12-18 | MG1_SHELL_NOTIFICATIONS_REPORT: signed by the owner with conditions (DEV-061) |
| 2026-12-12 | VOICE_SETUP.md added (DEV-141, DEC-039) |
| 2026-12-19 | RELEASE_TESTING_READINESS_REPORT: owner answers D2, D4, D7, D8, D9 recorded (DQ-01 and B-05 open) |
| 2026-12-19 | MG-2 (Phase 9): MG2_EXPORT_TASKS_REPORT added for the owner's decision (DEV-051) |
| 2026-12-20 | Phase 11 (maintenance), Stage 11.1: `docs/09-maintenance/` created with LOCAL_USE_BASELINE.md |
| 2026-12-20 | Phase 11, Stage 11.2: ISSUE_MANAGEMENT.md added; decision log now DEC-001 to DEC-052 |
| 2026-12-20 | Phase 11, Stage 11.3: MAINTENANCE_AGENT_WORKFLOW.md added |
| 2026-12-20 | Phase 11, Stage 11.4: DIAGNOSTICS_GUIDE.md added |
| 2026-12-20 | Phase 11, Stage 11.5: SECURITY_AND_DEPENDENCIES.md added |
| 2026-12-20 | Phase 11, Stage 11.7: BACKUP_ROLLBACK_COMPATIBILITY.md added |
| 2026-12-20 | Phase 11 final report: MAINTENANCE_READINESS_REPORT.md added as a draft |
| 2026-12-20 | Phase 12: P12_MEASUREMENT_BASELINE added (DEV-180) |
| 2026-12-20 | Phase 12: P12_SLICE1_REPORT added (slice 1 closing report, draft) |
| 2026-12-20 | Phase 12: P12_SLICE2_REPORT added (slice 2 closing report, draft) |
| 2026-12-20 | Phase 12: P12_SLICE3_REPORT added (slice 3 closing report, draft) |
| 2026-12-20 | Phase 12: P12_SLICE4_REPORT added (slice 4 closing report, draft) |
| 2026-12-22 | DEV-196: decision log now DEC-001 to DEC-053 |
| 2026-12-22 | Phase 12: P12_SLICE5_REPORT added (slice 5 closing report and the closure of Phase 12, draft) |
| 2026-12-22 | Phase 13: P13_M0_PLAN added (Milestone 13.0 audit and proposal, draft) |
| 2026-12-22 | Phase 13: P13_SLICE1_PLAN and P13_DEV202_UI_PROPOSAL added (awaiting approval) |
| 2026-12-22 | Phase 13: slice 1 plan and screen proposal approved by the owner; decision log now DEC-001 to DEC-054 |
| 2026-12-23 | Phase 13: P13_SLICE1_REPORT added (slice 1 closing report, draft) |
| 2026-12-23 | Phase 14: P14_M0_PLAN, P14_SLICE1_PLAN and P14_CUT_OUT_UI_PROPOSAL added (approved by the owner) |
| 2026-12-23 | P13_SLICE1_REPORT: slice 1 closed by the owner |
| 2026-12-23 | DEV-210: decision log now DEC-001 to DEC-055 |
| 2026-12-23 | DEV-213: decision log now DEC-001 to DEC-056 |
| 2026-12-23 | Phase 15: P15_M0_PLAN added (Milestone 15.0 audit and proposal, draft) |
| 2026-12-24 | Phase 15: P15_M0_PLAN §13 approved; P15_SLICE1_PLAN and P15_MOUTH_UI_PROPOSAL added, awaiting approval |
| 2026-12-24 | Phase 15: the slice 1 plan and screen proposal approved by the owner |
| 2026-12-24 | Phase 14: P14_SLICE1_REPORT added (slice 1 report, draft; the owner's run not done) |
| 2026-12-24 | Phase 14 slice 1 closed by the owner without the owner's run; Phase 15: DEV-220 started |
| 2026-12-24 | Phase 15: DEV-220 completed; DEV-221 built, awaiting approval; decision log now DEC-001 to DEC-057 |
| 2026-12-24 | Phase 15: DEV-221 approved by the owner; completed |
| 2026-12-24 | Phase 15: DEV-222 built, awaiting approval |
| 2026-12-24 | Phase 15: DEV-222 approved by the owner; completed |
| 2026-12-24 | Phase 16 (proposed): P16_M0_PLAN added (Milestone 16.0 analysis and proposal, draft) |
| 2026-12-25 | Phase 15: P15_SLICE1_REPORT added (slice 1 report, draft); DEV-223 started |
| 2026-12-25 | Phase 16: P16_SLICE1_PLAN and P16_TEMPLATES_UI_PROPOSAL added, awaiting approval; P16_M0_PLAN parked by the owner |
| 2026-12-25 | Phase 16: the slice 1 plan and screen proposal approved by the owner; decision log now DEC-001 to DEC-058 |
| 2026-12-25 | Phase 16A: P16A_SLICE1_PLAN and P16A_IMPORT_UI_PROPOSAL added, awaiting approval |
| 2026-12-25 | Phase 16A: the step 1 plan and screen proposal approved by the owner; decision log now DEC-001 to DEC-060; Phase 16's DEV-231 started and DEV-232 to DEV-235 paused |
| 2026-12-25 | Phase 16B: P16B_PLAN and P16B_PRODUCTION_PACK added, awaiting approval |
| 2026-12-25 | Phase 16B: the plan approved by the owner; the `production/` folder added (README, project-01, reference-video); DEV-250 started |
| 2026-12-25 | Phase 16C: P16C_PLAN added, awaiting approval |
| 2026-12-25 | Phase 16: DEV-231 built, not yet approved |
| 2026-12-25 | Phase 16C: the plan approved by the owner; KI-47 to KI-52 and DEV-254 registered |
| 2026-12-25 | Storybook reference: reference-video-2 and storybook-pack added to `production/`, for owner review |
| 2026-12-25 | Phase 16C: P16C_ACTING_MOVES_PLAN and P16C_ACTING_MOVES_UI_PROPOSAL added, awaiting approval |
| 2026-12-25 | Phase 16C: the acting moves plan and screen proposal approved by the owner; DEV-262, CHAR-15, CHAR-16 and DD-37 registered |
| 2026-12-25 | prompt-to-animation-assessment added to `production/`, for owner review |
| 2026-12-25 | Phase 16D: P16D_PLAN added, awaiting approval |
| 2026-12-25 | Prompt to animation, step 1: BUILD_FROM_PLAN_PLAN and BUILD_FROM_PLAN_UI_PROPOSAL added, awaiting approval |
| 2026-12-25 | Phase 16D: the plan approved by the owner; KI-56 to KI-61 and DEV-270 registered |
| 2026-12-25 | First reference video: reference-video rewritten with its scene table, and paper-puppet-pack added to `production/`, for owner review |
| 2026-12-25 | Whole-body poses chosen by the owner as the main style; the Build-from-a-plan proposal and its screen proposal widened for it, still awaiting approval |
| 2026-12-25 | Build from a plan: the plan and screen proposal approved by the owner; DEV-280 to DEV-283, STORY-06 to STORY-08 and DD-38 registered; decision log now DEC-001 to DEC-061 |
| 2026-12-25 | Fantasy videos: fantasy-video-assessment and throne-room-pack added to `production/`, for owner review |
| 2026-12-25 | Build from a plan: revision 2 (effects) of the plan and screen proposal, awaiting the owner's approval |
| 2026-12-25 | Prompt to animation without a language model: PROMPT_TO_ANIMATION_PLAN added, awaiting approval |
| 2026-12-25 | Prompt to animation: the plan approved by the owner; DEV-284 to DEV-287, STORY-09 to STORY-11, DEC-062 and DD-39 registered; decision log now DEC-001 to DEC-062 |
| 2026-12-26 | Paper puppet style for prompt animations: PAPER_PUPPET_PLAN and PAPER_PUPPET_UI_PROPOSAL added, awaiting approval |
| 2026-12-26 | Paper puppet style: the plan and screen proposal approved by the owner; DEV-288, STORY-12 and DD-40 registered; DEV-288 approved the same day |
| 2026-12-27 | PROJECT_STATUS added (the status history moved from CLAUDE.md); DEC-064 registered; decision log now DEC-001 to DEC-064 |
