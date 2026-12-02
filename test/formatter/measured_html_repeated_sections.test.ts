import ChordProParser from '../../src/parser/chord_pro_parser';
import { DomMeasurer } from '../../src/layout/measurement';
import MeasuredHtmlFormatter from '../../src/formatter/measured_html_formatter';
import { MeasuredHtmlLayout } from '../../src/rendering/html/measured_html_layout';
import { computeMeasuredHtmlLayout } from '../../src/formatter/compute_measured_html_layout';
import { drawMeasuredHtmlLayout } from '../../src/rendering/html/measured_html_drawer';
import { heredoc } from '../util/utilities';
import { installFakeDom } from '../util/fake_dom';

type RepeatedSections = 'full' | 'lyrics_only' | 'title_only' | 'hide';

function configuration(repeatedSections: RepeatedSections, mapped: boolean) {
  return {
    pageSize: { width: 800, height: 4000 },
    ...(mapped ? { renderOrder: 'mapped' as const, repeatPresentation: 'condensed' as const } : {}),
    layout: { sections: { base: { display: { repeatedSections } } } },
  };
}

/** The headings, chords and lyrics of a layout, in order */
function drawnText(layout: MeasuredHtmlLayout): string[] {
  return layout.paragraphs
    .flatMap((paragraph) => paragraph.groups.flatMap((group) => group.elements))
    .filter((element) => ['comment', 'chord', 'lyrics'].includes(element.type))
    .map((element) => element.content);
}

const vampChart = heredoc`
  {c: Vamp}
  [G]VAMP_BODY

  {c: Chorus}
  [A]CHORUS_BODY

  {c: Vamp}
  [G]VAMP_BODY

  {c: Verse 1}
  [E]VERSE_BODY`;

const kingChart = heredoc`
  {flow: I I V1 I C}

  {c: Intro}
  [D]INTRO_BODY

  {c: Verse 1}
  [G]VERSE_BODY

  {c: Chorus}
  [A]CHORUS_BODY`;

const recallChart = heredoc`
  {c: Chorus}
  [A]CHORUS_BODY

  {c: Verse 1}
  [G]VERSE_BODY

  {c: Chorus}`;

const cases: [string, string, boolean, RepeatedSections, string[]][] = [
  ['a written-out repeat in source order', vampChart, false, 'lyrics_only',
    ['Vamp', 'G', 'VAMP_BODY', 'Chorus', 'A', 'CHORUS_BODY', 'Vamp', 'VAMP_BODY', 'Verse 1', 'E', 'VERSE_BODY']],
  ['a written-out repeat in source order', vampChart, false, 'title_only',
    ['Vamp', 'G', 'VAMP_BODY', 'Chorus', 'A', 'CHORUS_BODY', 'Vamp', 'Verse 1', 'E', 'VERSE_BODY']],
  ['a written-out repeat in source order', vampChart, false, 'hide',
    ['Vamp', 'G', 'VAMP_BODY', 'Chorus', 'A', 'CHORUS_BODY', 'Verse 1', 'E', 'VERSE_BODY']],
  ['a written-out repeat in mapped order', vampChart, true, 'lyrics_only',
    ['Vamp', 'G', 'VAMP_BODY', 'Chorus', 'A', 'CHORUS_BODY', 'Vamp', 'VAMP_BODY', 'Verse 1', 'E', 'VERSE_BODY']],
  ['a written-out repeat in mapped order', vampChart, true, 'full',
    ['Vamp', 'G', 'VAMP_BODY', 'Chorus', 'A', 'CHORUS_BODY', 'Vamp', 'G', 'VAMP_BODY', 'Verse 1', 'E', 'VERSE_BODY']],
  ['a repeat after a condensed run', kingChart, true, 'lyrics_only',
    ['Intro (2x)', 'D', 'INTRO_BODY', 'Verse 1', 'G', 'VERSE_BODY', 'Intro', 'INTRO_BODY',
      'Chorus', 'A', 'CHORUS_BODY']],
  ['a repeat after a condensed run', kingChart, true, 'title_only',
    ['Intro (2x)', 'D', 'INTRO_BODY', 'Verse 1', 'G', 'VERSE_BODY', 'Intro', 'Chorus', 'A', 'CHORUS_BODY']],
  ['a recall that is only a heading', recallChart, false, 'lyrics_only',
    ['Chorus', 'A', 'CHORUS_BODY', 'Verse 1', 'G', 'VERSE_BODY', 'Chorus', 'CHORUS_BODY']],
  ['a recall that is only a heading', recallChart, false, 'hide',
    ['Chorus', 'A', 'CHORUS_BODY', 'Verse 1', 'G', 'VERSE_BODY']],
];

describe('MeasuredHtmlFormatter repeatedSections', () => {
  let dom: ReturnType<typeof installFakeDom>;

  beforeEach(() => {
    dom = installFakeDom();
  });

  afterEach(() => {
    dom.uninstall();
  });

  describe('computeMeasuredHtmlLayout()', () => {
    it.each(cases)('lays out %s with %s', (_name, chart, mapped, mode, expected) => {
      const measurer = new DomMeasurer();
      const layout = computeMeasuredHtmlLayout(new ChordProParser().parse(chart), {
        measurer,
        configuration: configuration(mode, mapped),
      });
      measurer.dispose();

      expect(drawnText(layout)).toEqual(expected);
    });
  });

  describe('format()', () => {
    it.each(cases)('draws %s with %s', (_name, chart, mapped, mode, expected) => {
      const container = dom.document.createElement('div');
      const formatter = new MeasuredHtmlFormatter(container);
      formatter.configure(configuration(mode, mapped));
      formatter.format(new ChordProParser().parse(chart));
      const layout = formatter.getLayout();
      formatter.dispose();

      expect(layout && drawnText(layout)).toEqual(expected);
    });
  });

  it('draws a lyrics_only repeat without its chord', () => {
    const measurer = new DomMeasurer();
    const layout = computeMeasuredHtmlLayout(new ChordProParser().parse(vampChart), {
      measurer,
      configuration: configuration('lyrics_only', false),
    });
    measurer.dispose();

    const container = dom.document.createElement('div');
    drawMeasuredHtmlLayout(layout, container);
    const html = container.outerHTML;

    expect(html.match(/>G</g)).toHaveLength(1);
    expect(html.match(/>VAMP_BODY</g)).toHaveLength(2);
  });
});
