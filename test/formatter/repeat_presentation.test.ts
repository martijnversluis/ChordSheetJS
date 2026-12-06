import ChordProParser from '../../src/parser/chord_pro_parser';
import HtmlDivFormatter from '../../src/formatter/html_div_formatter';
import PdfFormatter from '../../src/formatter/pdf_formatter';
import Song from '../../src/chord_sheet/song';
import StubbedPdfDoc from '../util/stubbed_pdf_doc';
import TextFormatter from '../../src/formatter/text_formatter';
import { heredoc } from '../util/utilities';

function parse(chordpro: string): Song {
  return new ChordProParser().parse(chordpro);
}

const song = parse(heredoc`
  {flow: V1 C1 C1}

  {start_of_verse: Verse 1}
  [G]Verse one
  {end_of_verse}

  {start_of_chorus: Chorus}
  [C]Chorus line
  {end_of_chorus}`);

describe('repeatPresentation', () => {
  describe('TextFormatter', () => {
    it('renders every occurrence in full by default', () => {
      expect(new TextFormatter({ renderOrder: 'mapped' }).format(song)).toEqual(heredoc`
        Verse 1
        G
        Verse one

        Chorus
        C
        Chorus line

        Chorus
        C
        Chorus line`);
    });

    it('renders adjacent occurrences once with a repeat label when condensed', () => {
      const formatter = new TextFormatter({ renderOrder: 'mapped', repeatPresentation: 'condensed' });

      expect(formatter.format(song)).toEqual(heredoc`
        Verse 1
        G
        Verse one

        Chorus (2x)
        C
        Chorus line`);
    });

    it('has no effect on source order rendering', () => {
      const formatter = new TextFormatter({ repeatPresentation: 'condensed' });

      expect(formatter.format(song)).toEqual(new TextFormatter().format(song));
    });
  });

  describe('HtmlDivFormatter', () => {
    it('renders adjacent occurrences once with a repeat label when condensed', () => {
      const formatter = new HtmlDivFormatter({ renderOrder: 'mapped', repeatPresentation: 'condensed' });
      const output = formatter.format(song);
      const labels = [...output.matchAll(/class="label">([^<]+)</g)].map(([, label]) => label);

      expect(labels).toEqual(['Verse 1', 'Chorus (2x)']);
    });
  });

  describe('with sections headed by a comment', () => {
    const commentHeadedSong = parse(heredoc`
      {title: Test Song}
      {flow: I I V1 I C}

      {c:Intro}
      [D]Opening line

      {c:Verse 1}
      [D]In the [G]darkness

      {c:Chorus}
      [D]Praise the [G]Father`);

    const condensed = { renderOrder: 'mapped' as const, repeatPresentation: 'condensed' as const };

    it('renders adjacent occurrences once with the count in the comment in TextFormatter', () => {
      expect(new TextFormatter(condensed).format(commentHeadedSong)).toEqual(heredoc`
        TEST SONG

        Intro (2x)
        D
        Opening line

        Verse 1
        D      G
        In the darkness

        Intro
        D
        Opening line

        Chorus
        D          G
        Praise the Father`);
    });

    it('renders adjacent occurrences once with the count in the comment in HtmlDivFormatter', () => {
      const output = new HtmlDivFormatter(condensed).format(commentHeadedSong);
      const comments = [...output.matchAll(/class="comment">([^<]+)</g)].map(([, comment]) => comment);

      expect(comments).toEqual(['Intro (2x)', 'Verse 1', 'Intro', 'Chorus']);
    });

    it('renders adjacent occurrences once with the count in the comment in PdfFormatter', () => {
      const formatter = new PdfFormatter(condensed);
      formatter.format(commentHeadedSong, StubbedPdfDoc);
      const doc = formatter.getDocumentWrapper().doc as StubbedPdfDoc;
      const headings = doc.renderedItems
        .filter((item) => item.type === 'text')
        .map((item) => (item as { text: string }).text)
        .filter((text) => ['Intro', 'Verse', 'Chorus'].some((name) => text.startsWith(name)));

      expect(headings).toEqual(['Intro (2x)', 'Verse 1', 'Intro', 'Chorus']);
    });

    it('describes the condensed song map with the count in the label', () => {
      const formatter = new TextFormatter(condensed);
      formatter.format(commentHeadedSong);

      expect(formatter.songMapEntries.map(String)).toEqual(['I1 (2x)', 'V1', 'I1', 'C1']);
      expect(formatter.songMapEntries.map((entry) => entry.displayLabel))
        .toEqual(['Intro (2x)', 'Verse 1', 'Intro', 'Chorus']);
    });

    it('does not add a second count to a comment that has one', () => {
      const countedSong = parse(heredoc`
        {c:Intro (2x)}
        [D]Opening line`);

      expect(new TextFormatter(condensed).format(countedSong)).toEqual(heredoc`
        Intro (2x)
        D
        Opening line`);
    });

    it('renders every occurrence with the comment as written by default', () => {
      const output = new HtmlDivFormatter({ renderOrder: 'mapped' }).format(commentHeadedSong);
      const comments = [...output.matchAll(/class="comment">([^<]+)</g)].map(([, comment]) => comment);

      expect(comments).toEqual(['Intro', 'Intro', 'Verse 1', 'Intro', 'Chorus']);
    });

    it('does not change the source chart', () => {
      new TextFormatter(condensed).format(commentHeadedSong);

      expect(new TextFormatter().format(commentHeadedSong)).toContain('Intro\nD\nOpening line');
      expect(new TextFormatter().format(commentHeadedSong)).not.toContain('(2x)');
    });
  });
});
