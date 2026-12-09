export type Score = Readonly<{
  correctChars: number
  incorrectChars: number
  grossWpm: number
  netWpm: number
  accuracy: number
}>

export function score(passage: string, input: string, elapsedMs: number): Score {
  let correctChars = 0
  for (let index = 0; index < input.length; index++) {
    if (input[index] === passage[index]) correctChars++
  }

  const elapsedMinutes = elapsedMs / 60000
  return {
    correctChars,
    incorrectChars: input.length - correctChars,
    grossWpm: elapsedMinutes > 0 ? input.length / 5 / elapsedMinutes : 0,
    netWpm: elapsedMinutes > 0 ? correctChars / 5 / elapsedMinutes : 0,
    accuracy: input.length ? correctChars / input.length * 100 : 100,
  }
}

export const formatWpm = (value: number) => Math.round(value).toString()
export const formatAccuracy = (value: number) => `${value.toFixed(1)}%`
