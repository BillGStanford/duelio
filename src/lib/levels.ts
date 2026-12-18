export const LEVELS = [
  { name: 'Newcomer', min: 0 }, { name: 'Voter', min: 10 }, { name: 'Critic', min: 50 },
  { name: 'Judge', min: 150 }, { name: 'Tastemaker', min: 400 }, { name: 'Oracle', min: 1000 },
];
export function levelFor(points: number) {
  let i = 0;
  while (i + 1 < LEVELS.length && points >= LEVELS[i + 1].min) i++;
  const next = LEVELS[i + 1];
  return { number: i + 1, name: LEVELS[i].name, next, progress: next ? (points - LEVELS[i].min) / (next.min - LEVELS[i].min) : 1 };
}
export const approval = (up: number, down: number) => (up + down ? Math.round((up / (up + down)) * 100) : null);
