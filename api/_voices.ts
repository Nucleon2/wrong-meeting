/** Microsoft's own licensed voices. One each, the same live and recorded. */
export const VOICES: Record<'marjorie' | 'dale' | 'anika' | 'colin' | 'harlow' | 'narrator', { voice: string; style?: string }> = {
  marjorie: { voice: 'en-GB-Emily' },
  dale: { voice: 'en-US-Ethan', style: 'excited' },
  anika: { voice: 'en-IN-Priya' },
  colin: { voice: 'en-GB-Harry', style: 'sad' },
  harlow: { voice: 'en-US-Jasper' },
  narrator: { voice: 'en-US-Sage', style: 'narrator' },
};
