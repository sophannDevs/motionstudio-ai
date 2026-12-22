# Voice quality evaluation (Phase 7)

The state of the voice evaluation after Phase 7. **No listening test has been run, so this page makes no quality claim for any language.** The technical results are in the [voice README](../../../experiments/voice/README.md).

- **Status:** technical part TESTED; listening quality NOT_RUN.
- **Responsible role:** Technical program manager · **Approver:** project owner · **Date:** 2026-12-12
- **Readers:** the owner, and the listeners once they are named.
- **Related:** [AI_MODEL_EVALUATION.md](AI_MODEL_EVALUATION.md) · [EXPERIMENT_REGISTRY.md](EXPERIMENT_REGISTRY.md) (TE-05) · [../POC_PLAN.md](../POC_PLAN.md) (PQ-09, D-05)

## 1. What was tested

The 33 design lines (11 each in English, Khmer and Korean) went through:
- VoxCPM2 on the Apple GPU (33 takes) and the CPU (9 takes);
- Piper with `en_US-ljspeech-high` (11 English takes).

The technical checks are listed in `experiments/voice/THRESHOLDS.md`. Every check passed: 33 of 33 on the GPU, 9 of 9 on the CPU, 11 of 11 for Piper. Determinism was recorded: VoxCPM2 gave 9 of 9 identical takes with a fixed torch seed; Piper gave 0 of 3.

## 2. What was not tested

| Question | Status | Needed |
|---|---|---|
| English naturalness and intelligibility against a rating agreed beforehand | NOT_RUN | Rating scale and raters (PQ-09) |
| Khmer and Korean intelligibility and naturalness | NOT_RUN | Native listeners, not yet named (D-05; PQ-13, VOICE-06) |
| Whether some takes are rushed or cut | NOT_RUN | Four GPU takes (en 4, en 6, km 10, ko 10) end at exactly 4.00 s; listeners should check them for missing words ([voice README](../../../experiments/voice/README.md) finding 5) |
| Voice cloning and consent | NOT_RUN | Consent record (REQ-09), cleared reference voice |
| Speaker voice for the product | Open | No speaker voice was chosen; the takes used package defaults. Owner decision |

**No language passes the voice gate,** and Khmer and Korean support is not claimed. The takes are kept locally in an ignored folder (`experiments/voice/audio/`) for the listening test. They are not committed.

## 3. Next step

For Khmer, run the test in §4. For English and Korean, name the raters and the rating scale, play them the local takes, and record the results in this file with a new change-history row.

## 4. Khmer listening test (prepared 2026-12-23, NOT_RUN)

One listener, the project owner, rates the Khmer voice. This covers the Khmer part of TE-05 and DEV-141 condition C3. No score has been recorded yet.

### 4.1 The two parts

| Part | What is played | Ready? |
|---|---|---|
| A | The 11 Khmer takes from Phase 7, made on the Apple GPU with the package defaults: `experiments/voice/audio/voxcpm-mps-km-01.wav` to `voxcpm-mps-km-11.wav` | Yes; the files are on the owner's Mac (ignored by Git) |
| B | Six new lines generated in the app's Voiceover screen, with the default voice settings and no voice reference | Text confirmed by the owner (§4.5); not generated yet |

Part A has English technical words in many lines. Part B has none and is the voice the app really makes, so Part B decides condition C3.

### 4.2 How to listen

1. Use headphones or good speakers in a quiet room.
2. Play a take **once without reading its text**. Score how clear it is.
3. Read its text (§4.4 or §4.5) and play it again. Score how natural it is, and note any wrong, missing or cut word.
4. For Part B, use a new project, so that the voice settings are the defaults. Paste the six lines into the script box, one line per row, choose **Import lines**, then **Generate all**. Score the first take of each line; do not regenerate before scoring.
5. After Part B, play all six in order and answer: does it sound like the same person throughout (yes or no)?

| Score | Clear (intelligibility) | Natural |
|---|---|---|
| 5 | Understood everything at once | Like a Khmer speaker |
| 4 | Understood everything, with a little effort | Small oddities only |
| 3 | Understood the main meaning | Clearly a machine, but acceptable |
| 2 | Understood only some words | Unpleasant or strange |
| 1 | Not understood | Not usable |

### 4.3 Pass rule (agreed by the owner on 2026-12-23, before any score was recorded)

A part passes when all of these are true:
- the average for Clear is 4.0 or more, and no take scores below 3;
- the average for Natural is 3.5 or more;
- at most one take has a wrong, missing or cut Khmer word.

Mistakes in English words are noted but do not count as wrong Khmer words. These numbers were chosen for this test, not taken from a standard.

### 4.4 Part A: text and scores

Read the text only after the first play. Text: `experiments/voice/lines.json`. Lengths were read from the WAV files.

| Take | Length | Text | Clear | Natural | Wrong, missing or cut words |
|---|---|---|---|---|---|
| A1 | 3.36 s | សួស្តី! ថ្ងៃនេះយើងរៀនពីរបៀបដែល Apache Kafka ដំណើរការ។ | | |  |
| A2 | 1.60 s | តើ Apache Kafka ជាអ្វី? | | |  |
| A3 | 3.36 s | វាជាវេទិកាចាក់ផ្សាយព្រឹត្តិការណ៍ដែលចែកចាយ។ | | |  |
| A4 | 3.04 s | ស្រមៃមើលកម្មវិធីរាប់សិបផ្ញើទិន្នន័យក្នុងពេលតែមួយ។ | | |  |
| A5 | 1.76 s | ស្តាប់ទៅដូចជាចរាចរណ៍ច្រើនណាស់។ | | |  |
| A6 | 1.92 s | Producer សរសេរព្រឹត្តិការណ៍ចូលក្នុង topic។ | | |  |
| A7 | 3.84 s | Broker រក្សាទុកពួកវាក្នុង partition តាមលំដាប់។ | | |  |
| A8 | 3.84 s | Consumer អានសារតាមល្បឿនរបស់ខ្លួន។ | | |  |
| A9 | 3.04 s | ដូច្នេះគ្មានអ្វីបាត់ទេ ប្រសិនបើ consumer យឺត? | | |  |
| A10 | 4.00 s | ត្រឹមត្រូវ — Kafka រក្សា log ជាប់លាប់។ | | | Check the ending: possible cut (§2) |
| A11 | 3.84 s | Producer, topic, consumer។ យល់ហើយ! | | |  |

### 4.5 Part B: text and scores

The text was drafted by an AI assistant. The owner checked it on 2026-12-23 and confirmed all six lines as correct, without changes, so a mistake heard in a take counts against the voice.

| Take | Text | What it tests | Clear | Natural | Wrong, missing or cut words |
|---|---|---|---|---|---|
| B1 | សួស្តី! ថ្ងៃនេះយើងនឹងរៀនរឿងថ្មីមួយជាមួយគ្នា។ | Greeting, two sentences | | | |
| B2 | តើអ្នកធ្លាប់ឃើញមេឃពេលព្រឹកព្រលឹមទេ? | Question tone | | | |
| B3 | ខ្ញុំមានប្អូនស្រីពីរនាក់ និងបងប្រុសម្នាក់។ | Family words, short pause | | | |
| B4 | នៅឆ្នាំពីរពាន់ម្ភៃប្រាំមួយ តម្លៃសៀវភៅនេះគឺប្រាំពាន់ប្រាំរយរៀល។ | A year and a price, written as Khmer words | | | |
| B5 | កាលពីព្រេងនាយ មានបុរសចំណាស់ម្នាក់រស់នៅក្បែរមាត់ទន្លេ ហើយរៀងរាល់ព្រឹក គាត់តែងតែចែវទូកទៅនេសាទត្រី ដើម្បីចិញ្ចឹមគ្រួសាររបស់គាត់។ | Long storytelling sentence | | | |
| B6 | អរគុណដែលបានទស្សនា! ជួបគ្នាម្តងទៀតនៅវគ្គក្រោយ។ | Closing line, two sentences | | | |

Same person throughout (yes or no): not answered.

### 4.6 Limits

- One listener is weaker evidence than several. VOICE-06 asks for native **listeners**. The owner decided on 2026-12-23 that one listener is enough to close DEV-141 condition C3 for use on the owner's own Mac. The VOICE-06 criterion itself is unchanged.
- The listener can see the text, which can raise the Clear score; hence the first play without reading.
- The test covers one voice on one Mac. It says nothing about English, Korean or other hardware.

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created at Phase 7 Stage I: technical results linked; listening NOT_RUN |
| 2026-12-23 | §4 added: Khmer listening test prepared (listener: the owner; pass rule PROPOSED); still NOT_RUN |
| 2026-12-23 | §4.3 pass rule agreed by the owner; one listener accepted for condition C3, local use only (§4.6); still NOT_RUN |
| 2026-12-23 | §4.5: the owner confirmed the six Part B lines as correct; not generated yet |
