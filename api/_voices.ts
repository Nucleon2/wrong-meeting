/** Microsoft's own licensed voices. One each, the same live and recorded. */
export const VOICES: Record<'marjorie' | 'dale' | 'anika' | 'colin' | 'harlow' | 'narrator', { voice: string; style?: string; speed?: number; also?: string }> = {
  marjorie: { voice: 'en-GB-Emily', speed: 0.94 },
  // each model takes five requests a minute, and only Dale's voice exists on this extra one
  dale: { voice: 'en-US-Grant', speed: 1.06, also: 'microsoft/mai-voice-2-flash' },
  anika: { voice: 'en-IN-Priya' },
  colin: { voice: 'en-GB-Harry', speed: 0.96 },
  harlow: { voice: 'en-US-Jasper' },
  narrator: { voice: 'en-US-Sage', style: 'narrator' },
};
