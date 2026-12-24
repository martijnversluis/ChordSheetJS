import { Chord, ChordProParser, TextFormatter } from '../../src';

// The bass is spelled by its distance from the root: the third of E is G#, whatever the song's key is.
const SPELLINGS: [string, string][] = [
  // Chord tones
  ['E/Ab', 'E/G#'], ['D/Gb', 'D/F#'], ['C#7/F', 'C#7/E#'], ['F#/C#', 'F#/C#'], ['G#/C', 'G#/B#'],
  ['Ab/D#', 'Ab/Eb'], ['Db/G#', 'Db/Ab'], ['Dbm/E', 'Dbm/Fb'], ['C#m/Fb', 'C#m/E'], ['F/D#', 'F/Eb'],
  ['Db/B', 'Db/Cb'], ['Em/Eb', 'Em/D#'], ['Am/Ab', 'Am/G#'], ['Cb/Cb', 'B/B'],
  // Other steps of the scale
  ['Am/Gb', 'Am/F#'], ['C/G#', 'C/Ab'], ['G/A', 'G/A'],
  // Half a step above the root the right name depends on where the bass goes, so it stays as written
  ['F/F#', 'F/F#'], ['F/Gb', 'F/Gb'], ['A/A#', 'A/A#'], ['A/Bb', 'A/Bb'], ['Eb/E', 'Eb/E'],
  // Halfway up the octave: a sharp fourth, or a flat fifth where the chord is minor or has one
  ['C/Gb', 'C/F#'], ['B/F', 'B/E#'], ['Em/A#', 'Em/Bb'], ['C7(b5)/F#', 'C7(b5)/Gb'], ['Bbm7(b5)/E', 'Bbm7(b5)/Fb'],
  ['Cdim/F#', 'Cdim/Gb'], ['Am7(#11)/Eb', 'Am7(#11)/D#'],
  // The fifth of an augmented chord and the seventh of a diminished one
  ['Caug/Ab', 'Caug/G#'], ['C+/Ab', 'C+/G#'], ['C7(#5)/Ab', 'C7(#5)/G#'], ['G#dim7/F', 'G#dim7/F'],
  ['F#o7/D#', 'F#o7/Eb'], ['F#6/Eb', 'F#6/D#'],
  // Would need a double sharp or flat
  ['D#/G', 'D#/G'], ['Cdim7/A', 'Cdim7/A'], ['Gb/G', 'Gb/G'], ['Db/A', 'Db/A'], ['Ebm/A', 'Ebm/A'],
  // Other notations
  ['Mi/Lab', 'Mi/Sol#'], ['/Ab', '/Ab'],
];

describe('spelling the bass of a chord', () => {
  it.each(SPELLINGS)('normalizes %s to %s', (written, expected) => {
    expect(Chord.parseOrFail(written).normalize(null, { normalizeSuffix: false }).toString()).toEqual(expected);
  });

  it('leaves an accidental that was asked for', () => {
    expect(Chord.parseOrFail('E/G#').useAccidental('b').normalize().toString()).toEqual('E/Ab');
  });

  it.each([
    ['F', 'E/Ab', 'E/G#', 'F#/A#'],
    ['C', 'D/Gb', 'D/F#', 'E/G#'],
    ['Em', 'Em/D#', 'Em/D#', 'F#m/E#'],
    ['C', 'Am/F#', 'Am/F#', 'Bm/G#'],
    ['Db', 'Db/Cb', 'Db/Cb', 'Eb/Db'],
    ['F', 'F/F#', 'F/F#', 'G/G#'],
    ['F', 'F/Gb', 'F/Gb', 'G/Ab'],
    // In a key with a flat in its name, that decides
    ['Bb', 'F/F#', 'F/Gb', 'G/G#'],
  ])('in %s, renders %s the same before and after changing key', (key, written, same, up) => {
    const song = new ChordProParser().parse(`{key: ${key}}\n[${written}]la`);
    const shown = (it: typeof song) => new TextFormatter().format(it).split('\n').find((line) => line.includes('/'));
    const moved = song.transpose(2);

    expect(shown(song)).toEqual(same);
    expect(shown(song.changeKey(key))).toEqual(same);
    expect(shown(moved)).toEqual(up);
    expect(shown(moved.changeKey(key))).toEqual(same);
  });
});
