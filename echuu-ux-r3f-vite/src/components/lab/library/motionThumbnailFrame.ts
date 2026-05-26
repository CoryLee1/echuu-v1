export function selectRepresentativeCandidate(scores: number[], candidates: number[]): number {
  if (candidates.length === 0) return 0;
  if (scores.length === 0) return candidates[Math.floor(candidates.length / 2)];
  let selectedIndex = 0;
  let selectedScore = Number.NEGATIVE_INFINITY;
  scores.forEach((score, index) => {
    if (score > selectedScore && candidates[index] !== undefined) {
      selectedIndex = index;
      selectedScore = score;
    }
  });
  return candidates[selectedIndex] ?? candidates[Math.floor(candidates.length / 2)];
}
