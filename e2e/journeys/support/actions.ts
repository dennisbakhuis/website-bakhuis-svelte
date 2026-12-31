/** Counts what a hand does, per editor task (docs/flows/07-editors.md). */

let counted = 0;

export const countAction = (times = 1): void => void (counted += times);
export const actionsSoFar = (): number => counted;
