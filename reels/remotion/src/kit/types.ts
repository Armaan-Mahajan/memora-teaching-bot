/** One spoken word with its time in reel seconds. From ElevenLabs' character alignment, or estimated until the voiceover exists. */
export type Word = { w: string; s: number; e: number; hl?: 'accent' | 'brand' | 'wrong' };
/** One line of the script. `id` is what scene code keys its beats to: beat('flip') = when that line starts. */
export type VoLine = { id: string; at: number; dur: number; text: string; words: Word[]; file?: string };
export type Vo = { source: 'estimate' | 'elevenlabs'; lines: VoLine[]; end: number;
  /** the one-take audio (public/<file>), placed at `at` s; only once the real voice exists */
  audio?: { file: string; at: number }; voice?: string; model?: string };
/** Input props for still renders (tools/stills.mjs): `slide` shows the whole of a line as the caption instead of the
 *  current 4-word phrase, for carousel slides and single images. */
export type StillProps = { slide?: { line: string } };
