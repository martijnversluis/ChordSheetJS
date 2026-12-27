import { heredoc } from '../util/utilities';

import type Song from '../../src/chord_sheet/song';
import {
  ChordLyricsPair,
  ChordProFormatter,
  ChordProParser,
  ChordsOverWordsParser,
  TextFormatter,
} from '../../src';

function chordLineKey(song: Song): string | null {
  return song.lines.find((line) => (
    line.items.some((item) => item instanceof ChordLyricsPair)
  ))?.key ?? null;
}

describe('transposing a song', () => {
  it('transposes with a delta', () => {
    const chordpro = heredoc`
      {key: C}
      Let it [Am]be, let it [C/G]be, let it [Fsus2]be, let it [C]be`;

    const changedSheet = heredoc`
      {key: D}
      Let it [Bm]be, let it [D/A]be, let it [Gsus2]be, let it [D]be`;

    const song = new ChordProParser().parse(chordpro);
    const updatedSong = song.transpose(2);

    expect(updatedSong.key).toEqual('D');
    expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
  });

  it('normalizes chords on transpose with a delta when enabled', () => {
    const chordpro = heredoc`
      {key: C}
      Let it [Am]be, let it [C/G]be, let it [Fsus2]be, let it [C]be`;

    const changedSheet = heredoc`
      {key: D}
      Let it [Bm]be, let it [D/A]be, let it [G2]be, let it [D]be`;

    const song = new ChordProParser().parse(chordpro);
    const updatedSong = song.transpose(2, { normalizeChordSuffix: true });

    expect(updatedSong.key).toEqual('D');
    expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
  });

  it('transposes new_key directives and uses them to normalize chords', () => {
    const chordpro = heredoc`
      {key: C}
      {new_key: G}
      [G]section`;

    const changedSheet = heredoc`
      {key: D}
      {new_key: A}
      [A]section`;

    const song = new ChordProParser().parse(chordpro);
    const updatedSong = song.transpose(2);

    expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
    expect(chordLineKey(updatedSong)).toEqual('A');
  });

  it('normalizes transposed chords in the new key after a negative delta', () => {
    const chordpro = heredoc`
      {key: C}
      {new_key: D}
      [C#]section`;

    const changedSheet = heredoc`
      {key: Bb}
      {new_key: C}
      [B]section`;

    const updatedSong = new ChordProParser().parse(chordpro).transpose(-2);

    expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
    expect(chordLineKey(updatedSong)).toEqual('C');
  });

  it('transposes chord grids in the new key', () => {
    const chordpro = heredoc`
      {key: C}
      {new_key: D}
      {start_of_grid}
      || C# . |
      {end_of_grid}`;

    const changedSheet = heredoc`
      {key: Bb}
      {new_key: C}
      {start_of_grid}
      || B . |
      {end_of_grid}`;

    const updatedSong = new ChordProParser().parse(chordpro).transpose(-2);

    expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
  });

  it('transposes the nk alias when no key directive is present', () => {
    const chordpro = heredoc`
      {nk: G}
      [G]section`;

    const changedSheet = heredoc`
      {nk: A}
      [A]section`;

    const updatedSong = new ChordProParser().parse(chordpro).transpose(2);

    expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
    expect(chordLineKey(updatedSong)).toEqual('A');
  });

  it('transposes multiple minor new_key directives without a song key', () => {
    const chordpro = heredoc`
      {new_key: Am}
      [Am]first
      {new_key: Dm}
      [Dm]second`;

    const changedSheet = heredoc`
      {new_key: Gm}
      [Gm]first
      {new_key: Cm}
      [Cm]second`;

    const updatedSong = new ChordProParser().parse(chordpro).transpose(-2);

    expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
    expect(updatedSong.lines.filter((line) => line.items.some((item) => item instanceof ChordLyricsPair))
      .map((line) => line.key)).toEqual(['Gm', 'Cm']);
  });

  it('normalizes chord suffixes in transposed new keys when enabled', () => {
    const chordpro = heredoc`
      {new_key: C}
      [Fsus2]section`;

    const changedSheet = heredoc`
      {new_key: D}
      [G2]section`;

    const updatedSong = new ChordProParser().parse(chordpro).transpose(2, { normalizeChordSuffix: true });

    expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
  });

  it('transposes new keys when decapo removes the capo', () => {
    const chordpro = heredoc`
      {key: C}
      {capo: 2}
      {new_key: G}
      [G]section`;

    const changedSheet = heredoc`
      {key: D}
      {new_key: A}
      [A]section`;

    const updatedSong = new ChordProParser().parse(chordpro).decapo();

    expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
  });

  it('transposes new keys when changing the song key', () => {
    const chordpro = heredoc`
      {key: C}
      {new_key: G}
      [G]section`;

    const changedSheet = heredoc`
      {key: D}
      {new_key: A}
      [A]section`;

    const updatedSong = new ChordProParser().parse(chordpro).changeKey('D');

    expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
  });

  it('keeps new keys unchanged when only setting the song key', () => {
    const chordpro = heredoc`
      {key: C}
      {new_key: G}
      [G]section`;

    const changedSheet = heredoc`
      {key: D}
      {new_key: G}
      [G]section`;

    const updatedSong = new ChordProParser().parse(chordpro).setKey('D');

    expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
    expect(chordLineKey(updatedSong)).toEqual('G');
  });

  it('transposes new keys when using the modifier alias', () => {
    const chordpro = heredoc`
      {key: F#}
      {new_key: C#}
      [C#]section`;

    const changedSheet = heredoc`
      {key: Gb}
      {new_key: Db}
      [Db]section`;

    const emitWarning = jest.spyOn(process, 'emitWarning').mockImplementation(() => {});
    const updatedSong = new ChordProParser().parse(chordpro).useModifier('b');

    expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
    expect(chordLineKey(updatedSong)).toEqual('Db');
    expect(emitWarning).toHaveBeenCalledWith(expect.stringContaining('useModifier is deprecated'));
    emitWarning.mockRestore();
  });

  it.each(['Q7x', ''])('keeps the previous key for invalid or empty new_key values (%s)', (value) => {
    const chordpro = `{key: C}\n{new_key: ${value}}\n[C#]section`;
    const updatedSong = new ChordProParser().parse(chordpro).transpose(-2);

    expect(new ChordProFormatter().format(updatedSong)).toContain('[Cb]section');
  });

  it('round trips new keys and leaves the source song unchanged', () => {
    const chordpro = heredoc`
      {key: C}
      {new_key: D}
      [C#]section`;

    const song = new ChordProParser().parse(chordpro);
    const formattedSong = new ChordProFormatter().format(song);
    const roundTrippedSong = song.transpose(2).transpose(-2);

    expect(new ChordProFormatter().format(roundTrippedSong)).toEqual(formattedSong);
    expect(new ChordProFormatter().format(song)).toEqual(formattedSong);
    expect(chordLineKey(song)).toEqual('D');
  });

  it('transposes up', () => {
    const chordpro = heredoc`
      {key: C}
      Let it [Am]be, let it [C/G]be, let it [Fsus2]be, let it [C]be`;

    const changedSheet = heredoc`
      {key: C#}
      Let it [A#m]be, let it [C#/G#]be, let it [F#sus2]be, let it [C#]be`;

    const song = new ChordProParser().parse(chordpro);
    const updatedSong = song.transposeUp();

    expect(updatedSong.key).toEqual('C#');
    expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
  });

  it('normalizes chords on transpose up when enabled', () => {
    const chordpro = heredoc`
      {key: C}
      Let it [Am]be, let it [C/G]be, let it [Fsus2]be, let it [C]be`;

    const changedSheet = heredoc`
      {key: C#}
      Let it [A#m]be, let it [C#/G#]be, let it [F#2]be, let it [C#]be`;

    const song = new ChordProParser().parse(chordpro);
    const updatedSong = song.transposeUp({ normalizeChordSuffix: true });

    expect(updatedSong.key).toEqual('C#');
    expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
  });

  it('transposes down', () => {
    const chordpro = heredoc`
      {key: D}
      Let it [Bm]be, let it [D/A]be, let it [Gsus2]be, let it [D]be`;

    const changedSheet = heredoc`
      {key: Db}
      Let it [Bbm]be, let it [Db/Ab]be, let it [Gbsus2]be, let it [Db]be`;

    const song = new ChordProParser().parse(chordpro);
    const updatedSong = song.transposeDown();

    expect(updatedSong.key).toEqual('Db');
    expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
  });

  it('normalizes on transpose down when enabled', () => {
    const chordpro = heredoc`
      {key: D}
      Let it [Bm]be, let it [D/A]be, let it [Gsus2]be, let it [D]be`;

    const changedSheet = heredoc`
      {key: Db}
      Let it [Bbm]be, let it [Db/Ab]be, let it [Gb2]be, let it [Db]be`;

    const song = new ChordProParser().parse(chordpro);
    const updatedSong = song.transposeDown({ normalizeChordSuffix: true });

    expect(updatedSong.key).toEqual('Db');
    expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
  });

  it('may be transposed without a key', () => {
    const chordpro = heredoc`
             Am         C/G        F          C
      Let it be, let it be, let it be, let it be`;

    const changedSheet = heredoc`
             Bm         D/A        G          D
      Let it be, let it be, let it be, let it be`;

    const song = new ChordsOverWordsParser().parse(chordpro);
    const updatedSong = song.transpose(2);

    expect(new TextFormatter().format(updatedSong)).toEqual(changedSheet);
  });

  describe('grid section', () => {
    it('transposes chords within grid sections', () => {
      const chordpro = heredoc`
        {key: C}
        {start_of_grid}
        || Am . . . | G . . . | C . . . | F . . . |
        {end_of_grid}`;

      const changedSheet = heredoc`
        {key: D}
        {start_of_grid}
        || Bm . . . | A . . . | D . . . | G . . . |
        {end_of_grid}`;

      const song = new ChordProParser().parse(chordpro);
      const updatedSong = song.transpose(2);

      expect(updatedSong.key).toEqual('D');
      expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
    });

    it('changes accidentals within grid sections', () => {
      const chordpro = heredoc`
        {key: C#}
        {start_of_grid}
        || C# . | F# . | G# . |
        {end_of_grid}`;

      const changedSheet = heredoc`
        {key: Db}
        {start_of_grid}
        || Db . | Gb . | Ab . |
        {end_of_grid}`;

      const song = new ChordProParser().parse(chordpro);
      const updatedSong = song.useAccidental('b');

      expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
    });

    it('normalizes chords within grid sections', () => {
      const chordpro = heredoc`
        {start_of_grid}
        || Cb . | E# . | B# . |
        {end_of_grid}`;

      const changedSheet = heredoc`
        {start_of_grid}
        || B . | F . | C . |
        {end_of_grid}`;

      const song = new ChordProParser().parse(chordpro);
      const updatedSong = song.normalizeChords();

      expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
    });
  });

  describe('ABC section', () => {
    it('does not alter ABC content when transposing', () => {
      const chordpro = heredoc`
        {key: C}
        {start_of_abc}
        X:1
        M:4/4
        L:1/4
        K:C
        ED | "Am"DCEG | "C/G"AGEE | "F"DCA,G, | "C"E2z2 |
        {end_of_abc}
        {start_of_chorus: Chorus}
        Let it [Am]be, let it [C/G]be, let it [F]be, let it [C]be
        {end_of_chorus}`;

      const changedSheet = heredoc`
        {key: Bb}
        {start_of_abc}
        X:1
        M:4/4
        L:1/4
        K:C
        ED | "Am"DCEG | "C/G"AGEE | "F"DCA,G, | "C"E2z2 |
        {end_of_abc}
        {start_of_chorus: Chorus}
        Let it [Gm]be, let it [Bb/F]be, let it [Eb]be, let it [Bb]be
        {end_of_chorus}`;

      const song = new ChordProParser().parse(chordpro);
      const updatedSong = song.transpose(-2);

      expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
    });

    it('does not alter ABC content with spaces in headers when transposing', () => {
      const chordpro = heredoc`
        {key: C}
        {start_of_abc}
        X: 1
        M: 4/4
        L: 1/4
        K: C
        ED | "Am"DCEG | "C/G"AGEE | "F"DCA,G, | "C"E2z2 |
        {end_of_abc}`;

      const changedSheet = heredoc`
        {key: Bb}
        {start_of_abc}
        X: 1
        M: 4/4
        L: 1/4
        K: C
        ED | "Am"DCEG | "C/G"AGEE | "F"DCA,G, | "C"E2z2 |
        {end_of_abc}`;

      const song = new ChordProParser().parse(chordpro);
      const updatedSong = song.transpose(-2);

      expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
    });
  });

  describe('key change', () => {
    const chordpro = heredoc`
      {key: B}
      [B]Something in the way she [Bmaj7]moves
      {key: G#}
      [G#]You're asking m[Cm/G]e will my love [Fm7]grow [G#/D#]`;

    const changedSheet = heredoc`
      {key: C}
      [C]Something in the way she [Cmaj7]moves
      {key: A}
      [A]You're asking m[C#m/G#]e will my love [F#m7]grow [A/E]`;

    it('normalizes when transposing', () => {
      const song = new ChordProParser().parse(chordpro);
      const updatedSong = song.transpose(1);

      expect(updatedSong.key).toEqual('C');
      expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
    });

    it('normalizes when setting key', () => {
      const song = new ChordProParser().parse(chordpro);
      const updatedSong = song.changeKey('C');

      expect(updatedSong.key).toEqual('C');
      expect(new ChordProFormatter().format(updatedSong)).toEqual(changedSheet);
    });
  });
});
