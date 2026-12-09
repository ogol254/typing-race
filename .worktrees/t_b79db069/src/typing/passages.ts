export const difficulties = { easy: 'Easy', medium: 'Medium', hard: 'Hard' } as const
export type Difficulty = keyof typeof difficulties

export type Passage = Readonly<{
  id: string
  difficulty: Difficulty
  text: string
}>

const pools = {
  easy: [
    { id: 'easy-park', difficulty: 'easy', text: 'We walk to the park in the early light. A small dog runs past us and stops by a tree. We sit on a bench and watch the leaves fall. On the way home we stop to buy bread and a bag of apples.' },
    { id: 'easy-rain', difficulty: 'easy', text: 'Rain taps on the roof. The cat curls up on a soft mat by the door. I put a pot of tea on the table and open a book. Soon the rain stops and the sun comes out. We step out to see the wet garden.' },
  ],
  medium: [
    { id: 'medium-market', difficulty: 'medium', text: 'At the Saturday market, vendors arranged rows of peaches, baskets of beans, and jars of honey. A baker set warm loaves on a wooden shelf. People paused to compare recipes before moving on to the next stall, where bunches of herbs scented the air.' },
    { id: 'medium-coast', difficulty: 'medium', text: 'The path followed the coast, passing patches of wild grass and low stone walls. From the highest point, we could see fishing boats returning to the harbor. By evening, mist had settled over the water and the lighthouse was the brightest thing on the shore.' },
  ],
  hard: [
    { id: 'hard-observatory', difficulty: 'hard', text: 'At 11:45 p.m., the observatory logged a 0.8-degree drift. "Recheck the calibration," Mara said; the discrepancy was small, but it persisted. After adjusting two counterweights (and tightening a stubborn bracket), the team recorded a second reading: 0.02 degrees.' },
    { id: 'hard-archive', difficulty: 'hard', text: 'The archivist cataloged an unusual find: 27 handwritten letters, each dated between 1896 and 1903. Several envelopes bore the stamp "Return to Sender"; others included pencil sketches. One sketch showed a narrow stairway, its dimensions marked as 3 x 12 feet.' },
  ],
} as const satisfies Record<Difficulty, readonly Passage[]>

export function selectPassage(difficulty: Difficulty, previousId?: string): Passage {
  const [first, second] = pools[difficulty]
  return first.id === previousId ? second : first
}

export function findPassage(difficulty: Difficulty, id: string): Passage | undefined {
  return pools[difficulty].find(passage => passage.id === id)
}
