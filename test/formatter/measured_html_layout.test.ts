import crypto from 'crypto';

import ChordProParser from '../../src/parser/chord_pro_parser';
import { DomMeasurer } from '../../src/layout/measurement';
import { FontConfiguration } from '../../src/formatter/configuration';
import MeasuredHtmlFormatter from '../../src/formatter/measured_html_formatter';
import { MeasuredHtmlLayout } from '../../src/rendering/html/measured_html_layout';
import { Measurer } from '../../src/layout/measurement/measurer';
import { computeMeasuredHtmlLayout } from '../../src/formatter/compute_measured_html_layout';
import { drawMeasuredHtmlLayout } from '../../src/rendering/html/measured_html_drawer';
import golden from '../fixtures/measured_html_golden.json';
import { fakeTextWidth, installFakeDom } from '../util/fake_dom';
import { measuredHtmlConfigurations, measuredHtmlSongs } from '../rendering/measured_html_cases';

const sha256 = (text: string) => crypto.createHash('sha256').update(text).digest('hex');

/**
 * A DOM-free measurer with the same widths as the fake DOM.
 */
function createFakeMeasurer(): Measurer & { calls: number; dispose: jest.Mock } {
  const measurer = {
    calls: 0,
    dispose: jest.fn(),
    measureText(text: string, font: FontConfiguration) {
      measurer.calls += 1;
      if (!text) return { width: 0, height: 0 };
      const lines = text.split('\n');
      const width = Math.max(...lines.map((line) => fakeTextWidth(line, font)));
      return { width, height: lines.length * (font.lineHeight ?? 1) * font.size };
    },
    measureTextWidth(text: string, font: FontConfiguration) {
      return measurer.measureText(text, font).width;
    },
    measureTextHeight(text: string, font: FontConfiguration) {
      return measurer.measureText(text, font).height;
    },
    splitTextToSize(text: string) {
      return text ? text.split('\n') : [];
    },
  };
  return measurer;
}

function findNonPlainValue(value: unknown, path = 'layout'): string | null {
  if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) return null;
  if (typeof value !== 'object') return `${path} is a ${typeof value}`;

  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== Array.prototype) {
    return `${path} is a ${prototype?.constructor?.name}`;
  }

  return Object.entries(value as Record<string, unknown>).reduce<string | null>(
    (found, [key, child]) => found || findNonPlainValue(child, `${path}.${key}`),
    null,
  );
}

describe('MeasuredHtmlFormatter layout and drawing', () => {
  let dom: ReturnType<typeof installFakeDom>;
  let consoleLog: jest.SpyInstance;

  beforeEach(() => {
    dom = installFakeDom();
    consoleLog = jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleLog.mockRestore();
    dom.uninstall();
  });

  function formatHtml(songName: string, configName: string, measurer?: Measurer): string {
    const container = dom.document.createElement('div');
    const formatter = new MeasuredHtmlFormatter(container, measurer ? { measurer } : {});
    formatter.configure(measuredHtmlConfigurations[configName]);
    formatter.format(measuredHtmlSongs[songName]());
    formatter.dispose();
    return container.outerHTML;
  }

  describe('format()', () => {
    // The hashes come from the HTML that format() drew before layout and drawing were split. If a change is meant
    // to alter the HTML, check the new output in a browser and then update the hashes.
    const cases = Object.keys(golden) as (keyof typeof golden)[];

    it.each(cases)('draws the same HTML as before the layout split for %s', (name) => {
      const [songName, configName] = name.split('/');

      const html = formatHtml(songName, configName);

      expect({ length: html.length, sha256: sha256(html) }).toEqual(golden[name]);
    });

    it('draws the same HTML from computeLayout() and draw() as from format()', () => {
      const formatHtmlString = formatHtml('longSong', 'twoColumnsSeveralPages', new DomMeasurer());

      const container = dom.document.createElement('div');
      const formatter = new MeasuredHtmlFormatter(container, { measurer: new DomMeasurer() });
      formatter.configure(measuredHtmlConfigurations.twoColumnsSeveralPages);
      const layout = formatter.computeLayout(measuredHtmlSongs.longSong());
      formatter.draw(structuredClone(layout));

      expect(container.outerHTML).toEqual(formatHtmlString);
      expect(formatter.getLayout()).toEqual(layout);
    });

    it('draws the same HTML with drawMeasuredHtmlLayout() into a used container', () => {
      const formatHtmlString = formatHtml('kingdomChordPro', 'fitColumnsAutoHeader');
      const measurer = new DomMeasurer();
      const layout = computeMeasuredHtmlLayout(measuredHtmlSongs.kingdomChordPro(), {
        measurer,
        configuration: measuredHtmlConfigurations.fitColumnsAutoHeader,
      });
      measurer.dispose();

      const container = dom.document.createElement('div');
      container.appendChild(dom.document.createElement('p'));
      drawMeasuredHtmlLayout(layout, container);

      expect(container.outerHTML).toEqual(formatHtmlString);
    });

    it('does not measure while drawing', () => {
      const measurer = createFakeMeasurer();
      const layout = computeMeasuredHtmlLayout(measuredHtmlSongs.longSong(), {
        measurer,
        configuration: measuredHtmlConfigurations.fitColumnsAutoHeader,
      });
      const { calls } = measurer;

      drawMeasuredHtmlLayout(layout, dom.document.createElement('div'));

      expect(measurer.calls).toBe(calls);
      expect(dom.document.body.childNodes).toHaveLength(0);
    });
  });

  describe('measurer injection', () => {
    it('measures with a given measurer and never disposes it', () => {
      const measurer = createFakeMeasurer();
      const formatter = new MeasuredHtmlFormatter(dom.document.createElement('div'), { measurer });
      formatter.configure(measuredHtmlConfigurations.singlePage);

      formatter.format(measuredHtmlSongs.kingdomChordPro());
      formatter.dispose();

      expect(measurer.calls).toBeGreaterThan(0);
      expect(measurer.dispose).not.toHaveBeenCalled();
      expect(dom.document.body.childNodes).toHaveLength(0);
    });

    it('makes one DOM measurer, removes it on dispose, and makes a new one when needed', () => {
      const formatter = new MeasuredHtmlFormatter(dom.document.createElement('div'));
      formatter.configure(measuredHtmlConfigurations.fitColumnsAutoHeader);

      formatter.format(measuredHtmlSongs.longSong());
      formatter.format(measuredHtmlSongs.longSong());
      expect(dom.document.body.childNodes).toHaveLength(1);

      formatter.dispose();
      formatter.dispose();
      expect(dom.document.body.childNodes).toHaveLength(0);

      formatter.format(measuredHtmlSongs.kingdomChordPro());
      expect(dom.document.body.childNodes).toHaveLength(1);
      formatter.dispose();
      expect(dom.document.body.childNodes).toHaveLength(0);
    });

    it('needs a container only to draw', () => {
      const formatter = new MeasuredHtmlFormatter(null, { measurer: createFakeMeasurer() });
      const layout = formatter.computeLayout(new ChordProParser().parse('{title: Test}\n[C]Hello'));

      expect(layout.paragraphs).toHaveLength(1);
      expect(() => formatter.draw(layout)).toThrow('needs a container');
    });
  });

  describe('computeMeasuredHtmlLayout()', () => {
    function computeLongLayout(): MeasuredHtmlLayout {
      return computeMeasuredHtmlLayout(measuredHtmlSongs.longSong(), {
        measurer: createFakeMeasurer(),
        configuration: measuredHtmlConfigurations.styled,
      });
    }

    it('returns plain data that survives structuredClone', () => {
      const layout = computeLongLayout();

      expect(findNonPlainValue(layout)).toBeNull();
      expect(structuredClone(layout)).toEqual(layout);
      expect(JSON.parse(JSON.stringify(layout))).toEqual(layout);
    });

    it('describes pages, paragraphs, lines and measured elements', () => {
      const layout = computeLongLayout();
      const elements = layout.paragraphs.flatMap(({ groups }) => groups.flatMap((group) => group.elements));

      expect(layout.pageCount).toBeGreaterThan(1);
      expect(layout.contentAreas).toHaveLength(layout.pageCount);
      expect(layout.maxUsedColumn).toBe(2);
      expect(layout.paragraphs[0].lines.length).toBeGreaterThan(0);
      expect(elements.some((element) => element.type === 'chord' && element.chordRuns)).toBe(true);
      expect(elements.find((element) => element.type === 'lyrics')).toMatchObject({
        width: expect.any(Number),
        className: 'cs-element cs-lyrics my-lyrics',
      });
      expect(layout.metadata.title).toBe('A Long Song');
      expect(layout.css).toEqual(expect.objectContaining({
        classPrefix: 'cs-',
        additionalCss: '.cs-chord { color: red; }',
      }));
    });
  });
});
