/** One spoken word with its time in reel seconds. From ElevenLabs' character alignment, or estimated until the voiceover exists. */
export type Word = { w: string; s: number; e: number; hl?: 'accent' | 'brand' | 'wrong' };
/** One line of the script. `id` is what scene code keys its beats to: beat('flip') = when that line starts. */
export type VoLine = { id: string; at: number; dur: number; text: string; words: Word[]; file?: string };
export type Vo = { source: 'estimate' | 'elevenlabs'; lines: VoLine[]; end: number };
