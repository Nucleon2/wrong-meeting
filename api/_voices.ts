/** Microsoft's own licensed voices. One each, the same live and recorded. */
export const VOICES: Record<'marjorie' | 'dale' | 'anika' | 'colin' | 'harlow' | 'narrator', { voice: string; style?: string; speed?: number }> = {
  marjorie: { voice: 'en-GB-Emily', speed: 0.94 },
  dale: { voice: 'en-US-Grant', speed: 1.06 },
  anika: { voice: 'en-IN-Priya' },
  colin: { voice: 'en-GB-Harry', speed: 0.96 },
  harlow: { voice: 'en-US-Jasper' },
  narrator: { voice: 'en-US-Sage', style: 'narrator' },
};
