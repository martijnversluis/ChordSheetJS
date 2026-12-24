const FLAT_FIFTH = /^(?:dim|o|°|ø|⌀)|[b\u266d-]5/;
const SHARP_ELEVENTH = /[#\u266f+]11/;
const SHARP_FIFTH = /aug|[#\u266f]5|\+(?!\d)|\+5/;
const DIMINISHED_SEVENTH = /^(?:dim|o|°)7/;

/** The distance in semitones at which a bass has no single right spelling. */
export const HALF_STEP = 1;

/**
 * The scale degrees a bass can be spelled as, by its distance in semitones from the root. The first is the right one.
 * The second is for when the first would need a double sharp or a double flat.
 */
const SCALE_DEGREES: [number, number][] = [
  [1, 1], [2, 1], [2, 3], [3, 2], [3, 4], [4, 3], [4, 5], [5, 6], [6, 5], [6, 7], [7, 6], [7, 1],
];

/**
 * Determines as which degrees of the scale on the root a bass can be spelled, in order of preference.
 * Only three distances depend on the chord: a flat fifth or sharp fourth, a sharp fifth or flat sixth, and a
 * diminished seventh or sixth.
 */
export function bassScaleDegrees(semitones: number, suffix: string, minor: boolean): [number, number] {
  const [degree, alternative] = SCALE_DEGREES[semitones];
  const hasFlatFifth = FLAT_FIFTH.test(suffix) || (minor && !SHARP_ELEVENTH.test(suffix));
  const isOtherDegree =
    (semitones === 6 && hasFlatFifth) ||
    (semitones === 8 && SHARP_FIFTH.test(suffix)) ||
    (semitones === 9 && DIMINISHED_SEVENTH.test(suffix));

  return isOtherDegree ? [alternative, degree] : [degree, alternative];
}
