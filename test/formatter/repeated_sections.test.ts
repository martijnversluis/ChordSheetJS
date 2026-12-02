import ChordProParser from '../../src/parser/chord_pro_parser';
import PdfFormatter from '../../src/formatter/pdf_formatter';
import StubbedPdfDoc from '../util/stubbed_pdf_doc';
import { heredoc } from '../util/utilities';

type RepeatedSections = 'full' | 'lyrics_only' | 'title_only' | 'hide';

interface DrawOptions {
  renderOrder?: 'source' | 'mapped';
  repeatPresentation?: 'full' | 'condensed';
}

/**
 * Draws a chart with the PDF formatter and returns the drawn headings, chords and lyrics in order. Chord diagrams
 * are off, so every chord comes from the chart body.
 */
function drawnText(chordpro: string, repeatedSections: RepeatedSections, options: DrawOptions = {}): string[] {
  const formatter = new PdfFormatter({
    ...options,
    layout: {
      chordDiagrams: { enabled: false },
      sections: { base: { display: { repeatedSections } } },
    },
  });

  formatter.format(new ChordProParser().parse(chordpro), StubbedPdfDoc);
  const doc = formatter.getDocumentWrapper().doc as StubbedPdfDoc;

  return doc.renderedItems
    .filter((item) => item.type === 'text')
    .map((item) => (item as { text: string }).text)
    .filter((text) => /_BODY|^(Vamp|Intro|Verse|Chorus)|^[A-G]$/.test(text));
}

describe('repeatedSections', () => {
  describe('in source order', () => {
    const vampChart = heredoc`
      {c: Vamp}
      [G]VAMP_BODY

      {c: Chorus}
      [A]CHORUS_BODY

      {c: Vamp}
      [G]VAMP_BODY`;

    it('draws a repeat in full with full', () => {
      expect(drawnText(vampChart, 'full')).toEqual([
        'Vamp', 'G', 'VAMP_BODY', 'Chorus', 'A', 'CHORUS_BODY', 'Vamp', 'G', 'VAMP_BODY',
      ]);
    });

    it('draws a repeat with its heading and lyrics but no chords with lyrics_only', () => {
      expect(drawnText(vampChart, 'lyrics_only')).toEqual([
        'Vamp', 'G', 'VAMP_BODY', 'Chorus', 'A', 'CHORUS_BODY', 'Vamp', 'VAMP_BODY',
      ]);
    });

    it('draws only the heading of a repeat with title_only', () => {
      expect(drawnText(vampChart, 'title_only')).toEqual([
        'Vamp', 'G', 'VAMP_BODY', 'Chorus', 'A', 'CHORUS_BODY', 'Vamp',
      ]);
    });

    it('leaves a repeat out with hide', () => {
      expect(drawnText(vampChart, 'hide')).toEqual(['Vamp', 'G', 'VAMP_BODY', 'Chorus', 'A', 'CHORUS_BODY']);
    });

    describe('with a recall that is only a heading', () => {
      const recallChart = heredoc`
        {c: Chorus}
        [A]CHORUS_BODY

        {c: Verse 1}
        [G]VERSE_BODY

        {c: Chorus}`;

      it.each([
        ['full', ['Chorus', 'A', 'CHORUS_BODY', 'Verse 1', 'G', 'VERSE_BODY', 'Chorus', 'A', 'CHORUS_BODY']],
        ['lyrics_only', ['Chorus', 'A', 'CHORUS_BODY', 'Verse 1', 'G', 'VERSE_BODY', 'Chorus', 'CHORUS_BODY']],
        ['title_only', ['Chorus', 'A', 'CHORUS_BODY', 'Verse 1', 'G', 'VERSE_BODY', 'Chorus']],
        ['hide', ['Chorus', 'A', 'CHORUS_BODY', 'Verse 1', 'G', 'VERSE_BODY']],
      ] as [RepeatedSections, string[]][])('draws the recall with %s', (mode, expected) => {
        expect(drawnText(recallChart, mode)).toEqual(expected);
      });
    });
  });

  describe('in mapped order', () => {
    const mapped: DrawOptions = { renderOrder: 'mapped', repeatPresentation: 'condensed' };

    describe('with a section written out twice', () => {
      const vampChart = heredoc`
        {c: Vamp}
        [G]VAMP_BODY

        {c: Chorus}
        [A]CHORUS_BODY

        {c: Vamp}
        [G]VAMP_BODY

        {c: Verse 1}
        [E]VERSE_BODY`;

      it.each([
        ['full', ['Vamp', 'G', 'VAMP_BODY', 'Chorus', 'A', 'CHORUS_BODY', 'Vamp', 'G', 'VAMP_BODY',
          'Verse 1', 'E', 'VERSE_BODY']],
        ['lyrics_only', ['Vamp', 'G', 'VAMP_BODY', 'Chorus', 'A', 'CHORUS_BODY', 'Vamp', 'VAMP_BODY',
          'Verse 1', 'E', 'VERSE_BODY']],
        ['title_only', ['Vamp', 'G', 'VAMP_BODY', 'Chorus', 'A', 'CHORUS_BODY', 'Vamp', 'Verse 1', 'E', 'VERSE_BODY']],
        ['hide', ['Vamp', 'G', 'VAMP_BODY', 'Chorus', 'A', 'CHORUS_BODY', 'Verse 1', 'E', 'VERSE_BODY']],
      ] as [RepeatedSections, string[]][])('draws the repeat with %s', (mode, expected) => {
        expect(drawnText(vampChart, mode, mapped)).toEqual(expected);
      });
    });

    describe('with a repeat after a condensed run', () => {
      const kingChart = heredoc`
        {flow: I I V1 I C}

        {c: Intro}
        [D]INTRO_BODY

        {c: Verse 1}
        [G]VERSE_BODY

        {c: Chorus}
        [A]CHORUS_BODY`;

      it.each([
        ['full', ['Intro (2x)', 'D', 'INTRO_BODY', 'Verse 1', 'G', 'VERSE_BODY', 'Intro', 'D', 'INTRO_BODY',
          'Chorus', 'A', 'CHORUS_BODY']],
        ['lyrics_only', ['Intro (2x)', 'D', 'INTRO_BODY', 'Verse 1', 'G', 'VERSE_BODY', 'Intro', 'INTRO_BODY',
          'Chorus', 'A', 'CHORUS_BODY']],
        ['title_only', ['Intro (2x)', 'D', 'INTRO_BODY', 'Verse 1', 'G', 'VERSE_BODY', 'Intro',
          'Chorus', 'A', 'CHORUS_BODY']],
        ['hide', ['Intro (2x)', 'D', 'INTRO_BODY', 'Verse 1', 'G', 'VERSE_BODY', 'Chorus', 'A', 'CHORUS_BODY']],
      ] as [RepeatedSections, string[]][])('counts the later Intro as a repeat with %s', (mode, expected) => {
        expect(drawnText(kingChart, mode, mapped)).toEqual(expected);
      });
    });
  });
});
