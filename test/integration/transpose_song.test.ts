import { heredoc } from '../util/utilities';

import {
  ChordProFormatter,
  ChordProParser,
  ChordsOverWordsParser,
  TextFormatter,
} from '../../src';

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

  describe('non-chord bracketed text', () => {
    it('leaves bracketed labels unchanged when changing key', () => {
      const chordpro = heredoc`
        {key: Em}
        [Chorus]la [Verse2]la [Bridge]la`;

      const expected = heredoc`
        {key: Dm}
        [Chorus]la [Verse2]la [Bridge]la`;

      const song = new ChordProParser().parse(chordpro);
      const updatedSong = song.changeKey('Dm');

      expect(new ChordProFormatter().format(updatedSong)).toEqual(expected);
    });

    it('transposes real chords while leaving non-chord labels untouched', () => {
      const chordpro = heredoc`
        {key: C}
        [Intro] [Am]Let it [C/G]be [Break] [G7alt]yeah [Ending]`;

      const expected = heredoc`
        {key: D}
        [Intro] [Bm]Let it [D/A]be [Break] [A7alt]yeah [Ending]`;

      const song = new ChordProParser().parse(chordpro);
      const updatedSong = song.transpose(2);

      expect(new ChordProFormatter().format(updatedSong)).toEqual(expected);
    });
  });
});
