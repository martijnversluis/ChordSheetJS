import { eachTestCase, heredoc } from '../util/utilities';

import PdfFormatter from '../../src/formatter/pdf_formatter';
import StubbedPdfDoc from '../util/stubbed_pdf_doc';

import {
  ChordProParser, ChordsOverWordsParser, HtmlDivFormatter, Key, Song, TextFormatter,
} from '../../src';

function renderedPdfTexts(song: Song): string[] {
  const formatter = new PdfFormatter({ layout: { chordDiagrams: { enabled: false } } });
  formatter.format(song, StubbedPdfDoc);
  const { doc } = (formatter as any).renderer.doc;

  return doc.renderedItems
    .filter(({ type }: { type: string }) => type === 'text')
    .map(({ text }: { text: string }) => text);
}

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

      expect(new TextFormatter({ key: Key.parse('D') }).format(song)).toEqual(heredoc`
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

  it('keeps the local key and transposition when cloning a song', () => {
    const song = new ChordProParser().parse(heredoc`
      {key: F#}
      [F#]one
      {key: Eb}
      [Cm]two
      {transpose: 2}
      [Cm]three`);

    expect(new TextFormatter().format(song.clone())).toEqual(new TextFormatter().format(song));
  });

  it.each(['key', 'new_key'])('renders chords in the local key in PDF after a {%s} directive', (directive) => {
    const song = new ChordProParser().parse(heredoc`
      {key: F#}
      {start_of_verse: Verse}
      [F#]one
      {end_of_verse}

      {${directive}: Eb}
      {start_of_chorus: Chorus}
      [Eb]two [Cm]three
      {end_of_chorus}`);

    expect(renderedPdfTexts(song)).toEqual(expect.arrayContaining(['F#', 'Eb', 'Cm']));
  });

  it('applies a {transpose} directive once in PDF', () => {
    const song = new ChordProParser().parse(heredoc`
      {key: C}
      [C]one

      {transpose: 2}
      [F]two`);

    expect(renderedPdfTexts(song)).toEqual(expect.arrayContaining(['C', 'G']));
  });

  it('renders chords in the local key when repeated sections are condensed', () => {
    const song = new ChordProParser().parse(heredoc`
      {key: F#}
      {start_of_verse: Verse}
      [F#]one
      {end_of_verse}

      {key: Eb}
      {start_of_chorus: Chorus}
      [Eb]two [Cm]three
      {end_of_chorus}

      {chorus}`);
    const formatter = new TextFormatter({ renderOrder: 'mapped', repeatPresentation: 'condensed' });

    expect(formatter.format(song)).toContain('Eb  Cm');
  });

  describe('with a chord style', () => {
    const format = (chordpro: string) => new TextFormatter().format(new ChordProParser().parse(chordpro));

    it('numbers chords relative to the local key', () => {
      expect(format(heredoc`
        {chord_style: number}
        {key: C}
        [C]one
        {key: Eb}
        [Ab]two`)).toEqual('1\none\n4\ntwo');
    });

    it.each(['key', 'new_key'])('ignores a {%s} directive with an invalid key', (directive) => {
      expect(format(heredoc`
        {chord_style: number}
        {key: C}
        [C]one
        {${directive}: G major}
        [G]two`)).toEqual('1\none\n5\ntwo');
    });

    it('evaluates meta expressions in key directives', () => {
      expect(format(heredoc`
        {meta: verse_key Eb}
        {chord_style: number}
        {key: %{verse_key}}
        [Ab]one`)).toEqual('4\none');
    });

    it.each(['key', 'new_key'])('ignores a conditional {%s} directive', (directive) => {
      expect(format(heredoc`
        {chord_style: number}
        {key: C}
        [C]one
        {${directive}-piano: Eb}
        [F]two`)).toEqual('1\none\n4\ntwo');
    });
  });

  describe('with a render key', () => {
    const chordpro = heredoc`
      {key: F#}
      [F#]one

      {key: Eb}
      [Eb]two [Cm]three [Ab]four [Bb]five`;

    eachTestCase(`
      # | renderKey | normalizeChords | chords          |
      - | --------- | --------------- | --------------- |
      1 | "F#"      | true            | "Eb Cm Ab Bb"   |
      2 | "F#"      | false           | "Eb Cm Ab Bb"   |
      3 | "G"       | true            | "E C#m A B"     |
      4 | "G"       | false           | "E C#m A B"     |
      5 | "E"       | true            | "Db Bbm Gb Ab"  |
      6 | "Bb"      | true            | "G Em C D"      |
      7 | "D"       | true            | "B G#m E F#"    |
    `, ({ renderKey, normalizeChords, chords }) => {
      const formatter = new TextFormatter({ key: Key.parse(renderKey), normalizeChords });
      const lines = formatter.format(new ChordProParser().parse(chordpro)).split('\n');

      expect(lines[3].trim().split(/\s+/).join(' ')).toEqual(chords);
    });

    it('numbers chords relative to the local key', () => {
      const song = new ChordProParser().parse(`{chord_style: number}\n${chordpro}`);
      const lines = new TextFormatter({ key: Key.parse('D') }).format(song).split('\n');

      expect(lines[3].trim().split(/\s+/)).toEqual(['1', '6m', '4', '5']);
    });
  });
});
