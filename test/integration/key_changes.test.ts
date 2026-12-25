import { heredoc } from '../util/utilities';

import {
  ChordProParser, ChordsOverWordsParser, HtmlDivFormatter, TextFormatter,
} from '../../src';

describe('key changes within a song', () => {
  describe.each(['key', 'new_key', 'nk'])('with a {%s} directive', (directive) => {
    const chordpro = heredoc`
      {key: F#}
      [F#]Woke up this [A#m]morning

      {${directive}: Eb}
      [Eb]Keep on [Cm]searching for the [Ab]way`;

    const expectedChordSheet = heredoc`
      F#           A#m
      Woke up this morning

      Eb      Cm                Ab
      Keep on searching for the way`;

    it.each([true, false])('renders chords as written in the local key (normalizeChords: %s)', (normalizeChords) => {
      const song = new ChordProParser().parse(chordpro);

      expect(new TextFormatter({ normalizeChords }).format(song)).toEqual(expectedChordSheet);
    });

    it('renders chords as written in HTML', () => {
      const html = new HtmlDivFormatter().format(new ChordProParser().parse(chordpro));

      expect(html).toContain('<div class="chord">Eb</div>');
      expect(html).toContain('<div class="chord">Cm</div>');
    });

    it('keeps the first key as the song key', () => {
      expect(new ChordProParser().parse(chordpro).key).toEqual('F#');
    });

    it('transposes to the render key by the distance from the song key', () => {
      const song = new ChordProParser().parse(heredoc`
        {key: C}
        [C]one
        {${directive}: G}
        [G]two`);

      expect(new TextFormatter({ key: 'D' }).format(song)).toEqual(heredoc`
        D
        one
        A
        two`);
    });
  });

  it('lets the latest key directive win', () => {
    const song = new ChordProParser().parse(heredoc`
      {key: C}
      [C]one
      {new_key: E}
      [G#m]two
      {key: Eb}
      [Eb]three`);

    expect(song.lines.map(({ key }) => key).slice(-1)).toEqual(['Eb']);
    expect(new TextFormatter().format(song)).toEqual(heredoc`
      C
      one
      G#m
      two
      Eb
      three`);
  });

  it('still transposes chords after a {transpose} directive', () => {
    const song = new ChordProParser().parse(heredoc`
      {key: C}
      [C]one
      {transpose: D}
      [C]two`);

    expect(new TextFormatter().format(song)).toEqual(heredoc`
      C
      one
      D
      two`);
  });

  it('supports key changes in chords over words sheets', () => {
    const song = new ChordsOverWordsParser().parse(heredoc`
      key: F#

      F#
      one
      key: Eb
      Eb  Cm
      two three`);

    expect(new TextFormatter().format(song)).toContain('Eb  Cm');
  });
});
