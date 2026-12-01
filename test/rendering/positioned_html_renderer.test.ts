import Chord from '../../src/chord';
import ChordLyricsPair from '../../src/chord_sheet/chord_lyrics_pair';
import Line from '../../src/chord_sheet/line';
import PositionedHtmlRenderer from '../../src/rendering/html/positioned_html_renderer';
import Song from '../../src/chord_sheet/song';
import Tag from '../../src/chord_sheet/tag';
import { drawMeasuredHtmlLayoutIntoDoc } from '../../src/rendering/html/measured_html_drawer';
import {
  FontConfiguration,
  LayoutContentItemWithLine,
  LayoutContentItemWithText,
  MeasuredHtmlFormatterConfiguration,
  measuredHtmlSpecificDefaults,
} from '../../src/formatter/configuration';

const HtmlDocWrapperMock = jest.fn();
const ConditionMock = jest.fn();
const ChordProParserMock = jest.fn();
const TextFormatterMock = jest.fn();
const getCaposMock = jest.fn();
const mockRenderChord = jest.fn((chord) => chord.toString());

jest.mock('../../src/rendering/html/html_doc_wrapper', () => ({
  __esModule: true,
  default: function HtmlDocWrapperStub(...args: any[]) {
    return HtmlDocWrapperMock(...args);
  },
}));

jest.mock('../../src/template_helpers', () => ({
  renderChord: (chord: Chord | string) => mockRenderChord(chord),
  isColumnBreak: (tag: any) => tag?.name === 'column_break' || tag?.type === 'column_break',
  isComment: (tag: any) => tag?.name === 'comment' || tag?.type === 'comment',
}));

jest.mock('../../src/rendering/pdf/js_pdf_renderer', () => ({
  __esModule: true,
  default: function JsPdfRendererStub() {},
}));

jest.mock('../../src/layout/engine/condition', () => ({
  __esModule: true,
  default: function ConditionStub(...args: any[]) {
    return ConditionMock(...args);
  },
}));

jest.mock('../../src/parser/chord_pro_parser', () => ({
  __esModule: true,
  default: () => ChordProParserMock(),
}));

jest.mock('../../src/formatter/text_formatter', () => ({
  __esModule: true,
  default: () => TextFormatterMock(),
}));

jest.mock('../../src/helpers', () => ({
  getCapos: () => getCaposMock(),
}));

interface ConditionCall {
  rule: any;
  metadata: Record<string, any>;
}

interface AddedElement {
  element: MockElement;
  x: number;
  y: number;
}

interface DocStub {
  pageSize: { width: number; height: number };
  currentPage: number;
  totalPages: number;
  pages: MockElement[];
  addedElements: AddedElement[];
  newPage: jest.Mock;
  setPage: jest.Mock;
  createPage: jest.Mock;
  eachPage: jest.Mock;
  addElement: jest.Mock;
  setContentFrame: jest.Mock;
  getTextDimensions: jest.Mock;
  getTextWidth: jest.Mock;
  splitTextToSize: jest.Mock;
  dispose: jest.Mock;
}

interface RendererSetup {
  renderer: PositionedHtmlRenderer;
  song: Song;
  container: MockElement;
  config: MeasuredHtmlFormatterConfiguration;
  doc: DocStub;
}

interface TestParagraphLayout {
  units: any[][];
  addSpacing: boolean;
  sectionType: string;
}

class MockElement {
  public style: Record<string, string> = {};

  public className = '';

  public textContent = '';

  public src = '';

  public children: MockElement[] = [];

  public parentNode: MockElement | null = null;

  private readonly classSet = new Set<string>();

  public classList = {
    add: (...classes: string[]) => {
      classes.forEach((cls) => this.classSet.add(cls));
    },
    contains: (cls: string) => this.classSet.has(cls),
  };

  constructor(public readonly tagName: string) {}

  appendChild<T extends MockElement>(child: T): T {
    const node = child;
    node.parentNode = this;
    this.children.push(node);
    return node;
  }

  removeChild(child: MockElement): void {
    const node = child;
    this.children = this.children.filter((current) => current !== node);
    node.parentNode = null;
  }
}

const globalAny = globalThis as typeof globalThis & { document: any };

describe('PositionedHtmlRenderer', () => {
  let parseMock: jest.Mock;
  let formatMock: jest.Mock;
  let conditionReturnValue: boolean;
  let conditionCalls: ConditionCall[];

  beforeEach(() => {
    HtmlDocWrapperMock.mockReset();
    ConditionMock.mockReset();
    ChordProParserMock.mockReset();
    TextFormatterMock.mockReset();
    getCaposMock.mockReset();
    mockRenderChord.mockClear();

    parseMock = jest.fn();
    formatMock = jest.fn();

    ChordProParserMock.mockReturnValue({ parse: parseMock });
    TextFormatterMock.mockReturnValue({ format: formatMock });

    getCaposMock.mockReturnValue({
      0: 'C',
      1: 'Db',
      2: 'D',
      3: 'Eb',
      4: 'E',
    });

    conditionReturnValue = true;
    conditionCalls = [];

    ConditionMock.mockImplementation((rule: any, metadata: Record<string, any>) => ({
      evaluate: () => {
        conditionCalls.push({ rule, metadata });
        return conditionReturnValue;
      },
    }));

    const head = new MockElement('head');
    const body = new MockElement('body');

    globalAny.document = {
      head,
      body,
      createElement: jest.fn((tag: string) => new MockElement(tag)),
    };
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  function cloneDefaults(): MeasuredHtmlFormatterConfiguration {
    return JSON.parse(JSON.stringify(measuredHtmlSpecificDefaults)) as MeasuredHtmlFormatterConfiguration;
  }

  function deepMerge<T>(target: T, source: Partial<T>): T {
    const result: any = Array.isArray(target) ? [...(target as any)] : { ...(target as any) };

    Object.entries(source).forEach(([key, value]) => {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        const baseValue = result[key] ?? {};
        result[key] = deepMerge(baseValue, value as any);
      } else {
        result[key] = value;
      }
    });

    return result;
  }

  function createConfig(
    overrides: Partial<MeasuredHtmlFormatterConfiguration> = {},
  ): MeasuredHtmlFormatterConfiguration {
    const config = cloneDefaults();
    return deepMerge(config, overrides);
  }

  function createDocStub(): DocStub {
    const doc: DocStub = {
      pageSize: { width: 600, height: 800 },
      currentPage: 1,
      totalPages: 1,
      pages: [new MockElement('div')],
      addedElements: [],
      newPage: jest.fn(() => {
        doc.currentPage += 1;
        if (doc.currentPage > doc.totalPages) {
          const page = new MockElement('div');
          doc.pages.push(page);
          doc.totalPages = doc.pages.length;
        }
      }),
      setPage: jest.fn((page: number) => {
        doc.currentPage = page;
        while (doc.totalPages < page) {
          doc.pages.push(new MockElement('div'));
          doc.totalPages = doc.pages.length;
        }
      }),
      createPage: jest.fn(() => {
        const page = new MockElement('div');
        doc.pages.push(page);
        doc.totalPages = doc.pages.length;
        return page;
      }),
      eachPage: jest.fn((callback: (page: MockElement, index: number) => void) => {
        doc.pages.forEach((page, index) => {
          doc.currentPage = index + 1;
          callback(page, index);
        });
      }),
      addElement: jest.fn((element: MockElement, x: number, y: number) => {
        doc.addedElements.push({ element, x, y });
      }),
      setContentFrame: jest.fn(),
      getTextDimensions: jest.fn((text: string, font: FontConfiguration) => ({
        w: text.length * (font.size || 1),
        h: font.size || 1,
      })),
      getTextWidth: jest.fn((text: string, font: FontConfiguration) => text.length * (font.size || 1)),
      splitTextToSize: jest.fn((text: string) => text.split('\n')),
      dispose: jest.fn(),
    };

    return doc;
  }

  function createRenderer(overrides: Partial<MeasuredHtmlFormatterConfiguration> = {}): RendererSetup {
    const container = new MockElement('div');
    const baseOverrides: Partial<MeasuredHtmlFormatterConfiguration> = {
      pageSize: { width: 600, height: 800 },
      layout: {
        global: {
          margins: {
            top: 40,
            bottom: 30,
            left: 50,
            right: 40,
          },
          contentWidth: 'page',
        },
        sections: {
          global: {
            columnCount: 2,
            columnWidth: 240,
            columnSpacing: 18,
            chordLyricSpacing: 6,
            paragraphSpacing: 12,
            chordSpacing: 3,
            linePadding: 4,
            minColumnWidth: 150,
            maxColumnWidth: 260,
          },
          base: {
            display: {
              lyricsOnly: false,
            },
          },
        },
        header: {
          height: 45,
          content: [],
        },
        footer: {
          height: 25,
          content: [],
        },
      },
      cssClassPrefix: 'test-',
      cssClasses: {
        chord: 'chord-class',
        lyrics: 'lyrics-class',
        sectionLabel: 'section-class',
        comment: 'comment-class',
        header: 'header-class',
        footer: 'footer-class',
      },
    };

    const config = createConfig(deepMerge(baseOverrides, overrides));

    const song = new Song({ title: 'Test Song', artist: 'Tester', key: 'C' });
    song.metadata.set('capo', '1');
    song.metadata.set('key', 'C');

    const doc = createDocStub();
    HtmlDocWrapperMock.mockImplementation(() => doc);

    const renderer = new PositionedHtmlRenderer(song, container as unknown as any, config);

    return {
      renderer,
      song,
      container,
      config,
      doc,
    };
  }

  function createAdaptiveRenderer(
    contentWidth: 'page' | 'fit-columns' = 'fit-columns',
    columnOverrides: Record<string, unknown> = {},
  ): RendererSetup {
    const setup = createRenderer({
      pageSize: { width: 1_736, height: 764 },
      layout: {
        global: {
          margins: {
            top: 18, right: 32, bottom: 10, left: 48,
          },
          contentWidth,
        },
        sections: {
          global: {
            columnCount: undefined,
            columnWidth: 0,
            columnSpacing: 48,
            minColumnWidth: 350,
            maxColumnWidth: 400,
            ...columnOverrides,
          },
        },
      } as any,
    });
    setup.doc.pageSize = { width: 1_736, height: 764 };
    setup.renderer.initialize();
    return setup;
  }

  function positionedParagraph(page: number, column: number) {
    return {
      x: 48 + (column - 1) * 426,
      y: page === 1 ? 120 : 52,
      width: 260,
      height: 120,
      content: `Page ${page} column ${column}`,
      type: 'lyrics',
      page,
      column,
    };
  }

  function renderParagraphElements(renderer: PositionedHtmlRenderer, elements: any[]): void {
    jest.spyOn(renderer as any, 'renderLineItems').mockImplementation(() => {
      (renderer as any).elements.push(...elements);
    });
    (renderer as any).renderParagraphs([{
      units: [[{} as any]],
      addSpacing: false,
      sectionType: 'verse',
    }]);
  }

  function drawPlanned(renderer: PositionedHtmlRenderer): void {
    const layout = renderer.getMeasuredHtmlLayout({ totalPages: 1, maxUsedColumn: 0 });
    drawMeasuredHtmlLayoutIntoDoc(layout, renderer.getDoc());
  }

  function drawSingleElement(renderer: PositionedHtmlRenderer, doc: DocStub, element: any): MockElement {
    renderParagraphElements(renderer, [element]);
    drawPlanned(renderer);
    const paragraphDiv = doc.addElement.mock.calls[0][0] as MockElement;
    return paragraphDiv.children[0];
  }

  describe('construction and configuration', () => {
    it('instantiates HtmlDocWrapper and exposes container', () => {
      const {
        renderer,
        container,
        config,
        doc,
      } = createRenderer();

      expect(HtmlDocWrapperMock).toHaveBeenCalledWith(container, {
        width: config.pageSize.width,
        height: config.pageSize.height,
      }, undefined);
      expect(renderer.getDoc()).toBe(doc);
      expect(renderer.getHTML()).toBe(container);
    });

    it('returns font configuration for a given object type', () => {
      const { renderer, config } = createRenderer();
      expect(renderer.getFontConfiguration('chord')).toEqual(config.fonts.chord);
      expect(renderer.getFontConfiguration('text')).toEqual(config.fonts.text);
    });

    it('resolves token fonts from the configured chord font', () => {
      const { renderer } = createRenderer({
        fonts: {
          chord: {
            name: 'Custom', size: 17, weight: 900, color: 'red',
          },
        } as any,
      });

      expect(renderer.getFontConfiguration('rhythmSymbol')).toMatchObject({
        name: 'Custom', size: 17, weight: 500, color: 'red',
      });
      expect(renderer.getFontConfiguration('barline')).toMatchObject({
        name: 'Custom', size: 17, weight: 900, color: 'red',
      });
      expect(renderer.getFontConfiguration('instruction')).toMatchObject({
        name: 'Custom', size: 17, weight: 900, color: 'red',
      });
    });

    it('provides document metadata including dimensions and page info', () => {
      const { renderer, doc } = createRenderer();
      (renderer as any).renderTime = 3.5;
      doc.currentPage = 2;
      doc.totalPages = 3;

      const metadata = renderer.getDocumentMetadata();

      expect(metadata.pageWidth).toBe(doc.pageSize.width);
      expect(metadata.pageHeight).toBe(doc.pageSize.height);
      expect(metadata.marginLeft).toBe(renderer.dimensions.margins.left);
      expect(metadata.marginRight).toBe(renderer.dimensions.margins.right);
      expect(metadata.currentPage).toBe(2);
      expect(metadata.totalPages).toBe(3);
      expect(metadata.renderTime).toBe(3.5);
      expect(metadata.dimensions).toBe(renderer.dimensions);
    });
  });

  describe('backend lifecycle', () => {
    it('injects additional CSS on initialization', () => {
      const css = '.test { color: red; }';
      const { renderer } = createRenderer({ additionalCss: css });
      const { document } = globalAny;

      (renderer as any).initializeBackend();

      expect(document.createElement).toHaveBeenCalledWith('style');
      const styleElement = (document.createElement as jest.Mock).mock.results[0].value as MockElement;
      expect(styleElement.textContent).toBe(css);
      expect(document.head.children).toContain(styleElement);
    });

    it('plans new pages, draws them through HtmlDocWrapper and delegates disposal', () => {
      const { renderer, doc } = createRenderer();
      (renderer as any).createNewPage();
      expect(renderer.getMeasuredHtmlLayout({ totalPages: 2, maxUsedColumn: 1 }).pageCount).toBe(2);

      drawPlanned(renderer);
      expect(doc.createPage).toHaveBeenCalledTimes(1);

      renderer.dispose();
      expect(doc.dispose).toHaveBeenCalledTimes(1);
    });
  });

  describe('paragraph and line rendering', () => {
    it('groups paragraph elements by page and preserves spacing', () => {
      const { renderer, doc } = createRenderer();
      const layouts: TestParagraphLayout[] = [
        {
          units: [[{} as any]],
          addSpacing: true,
          sectionType: 'verse',
        },
        {
          units: [[{} as any]],
          addSpacing: false,
          sectionType: 'chorus',
        },
      ];

      const originalY = (renderer as any).y;
      (renderer as any).y = 120;

      const renderLinesSpy = jest.spyOn(renderer as any, 'renderLineItems').mockImplementation(() => {
        (renderer as any).elements.push(
          {
            x: 20,
            y: 140,
            width: 60,
            height: 14,
            content: 'Lyric',
            type: 'lyrics',
            page: 1,
            column: 1,
          },
          {
            x: 40,
            y: 160,
            width: 50,
            height: 10,
            content: 'Chord',
            type: 'chord',
            page: 2,
            column: 1,
          },
        );
      });

      (renderer as any).renderParagraphs(layouts);
      drawPlanned(renderer);

      expect(renderLinesSpy).toHaveBeenCalledTimes(2);
      expect(doc.setPage).toHaveBeenNthCalledWith(1, 1);
      expect(doc.setPage).toHaveBeenNthCalledWith(2, 2);
      expect(doc.addElement).toHaveBeenCalledTimes(4);

      const paragraphDiv = doc.addElement.mock.calls[0][0] as MockElement;
      expect(paragraphDiv.style.left).toBe('20px');
      expect(paragraphDiv.style.top).toBe('140px');
      expect(paragraphDiv.children).toHaveLength(1);
      expect(paragraphDiv.children[0].style.left).toBe('0px');
      expect(paragraphDiv.children[0].style.top).toBe('0px');

      const paragraphSpacing = (renderer as any).getParagraphSpacing();
      expect((renderer as any).y).toBe(120 + paragraphSpacing);
      (renderer as any).y = originalY;
    });

    it('fits one song-wide content frame without changing paragraph coordinates', () => {
      const { renderer, doc } = createAdaptiveRenderer();

      renderer.setContentFrame(2);
      renderParagraphElements(renderer, [
        positionedParagraph(1, 1),
        positionedParagraph(1, 2),
        positionedParagraph(2, 1),
      ]);
      drawPlanned(renderer);

      expect(doc.setContentFrame).toHaveBeenCalledWith({
        left: 474,
        sourceLeft: 48,
        width: 804,
      });
      const paragraphs = doc.addElement.mock.calls.map(([element]) => element as MockElement);
      expect(paragraphs.map(({ style }) => style.translate)).toEqual([
        undefined, undefined, undefined,
      ]);
      expect(paragraphs.map(({ style }) => style.left)).toEqual([
        '48px', '474px', '48px',
      ]);
    });

    it('uses page width without creating a content frame', () => {
      const { renderer, doc } = createAdaptiveRenderer('page');

      renderer.setContentFrame(2);

      expect(doc.setContentFrame).toHaveBeenCalledWith(null);
    });

    it('keeps page width when no body columns render', () => {
      const { renderer, doc } = createAdaptiveRenderer('fit-columns');

      renderer.setContentFrame(0);

      expect(doc.setContentFrame).toHaveBeenCalledWith(null);
    });

    it.each([
      ['explicit count', { columnCount: 4, minColumnWidth: undefined, maxColumnWidth: undefined }, 474, 804],
      ['minimum width', { columnCount: undefined, minColumnWidth: 350, maxColumnWidth: undefined }, 474, 804],
      ['maximum width', { columnCount: undefined, minColumnWidth: undefined, maxColumnWidth: 400 }, 332, 1_088],
      ['width range', { columnCount: undefined, minColumnWidth: 350, maxColumnWidth: 400 }, 474, 804],
    ])('uses renderer geometry for %s columns', (_name, columnOverrides, left, width) => {
      const { renderer, doc } = createAdaptiveRenderer('fit-columns', columnOverrides);

      renderer.setContentFrame(2);

      expect(doc.setContentFrame).toHaveBeenCalledWith({
        left,
        sourceLeft: 48,
        width,
      });
    });

    it('renders chords, lyrics, comments, and handles column breaks', () => {
      const { renderer } = createRenderer();
      renderer.initialize();

      const chordPair = new ChordLyricsPair('C', 'Hello');
      const commentTag = new Tag('comment', 'Note');
      const columnBreakTag = new Tag('column_break');
      const line = new Line();
      line.addItem(chordPair);
      line.addItem(commentTag);

      const lineLayouts = [
        {
          type: 'ChordLyricsPair',
          lineHeight: 20,
          items: [
            { item: chordPair, width: 50, chordHeight: 10 },
            { item: commentTag, width: 40 },
          ],
          line,
        },
        {
          type: 'Tag',
          lineHeight: 0,
          items: [{ item: columnBreakTag, width: 0 }],
        },
      ];

      (renderer as any).renderLines(lineLayouts);

      const { elements, currentColumn, currentPage } = renderer as any;
      expect(elements.some((el: any) => el.type === 'chord')).toBe(true);
      expect(elements.some((el: any) => el.type === 'lyrics')).toBe(true);
      expect(elements.some((el: any) => el.type === 'comment')).toBe(true);
      expect(currentColumn).toBe(2);
      expect(currentPage).toBe(1);
    });

    it('renders chord-line tokens with semantic types and font roles', () => {
      const { renderer } = createRenderer({
        fonts: {
          chord: {
            name: 'Custom', size: 17, weight: 700, color: 'red',
          },
          rhythmSymbol: { inherit: 'chord', weight: 500 },
          barline: { inherit: 'chord' },
          instruction: { inherit: 'chord' },
          noChord: { inherit: 'chord' },
        } as any,
      });
      renderer.initialize();

      const pairs = ['D2', '/', 'x', '|', ':||', '(6x)', 'N.C.']
        .map((chords) => new ChordLyricsPair(chords));
      const line = new Line();
      pairs.forEach((pair) => line.addItem(pair));

      (renderer as any).renderLines([{
        type: 'ChordLyricsPair',
        lineHeight: 20,
        items: pairs.map((item) => ({ item, width: 50, chordHeight: 17 })),
        line,
      }]);

      const tokens = (renderer as any).elements.map((element: any) => ({
        content: element.content,
        type: element.type,
        weight: element.style.weight,
        tokenVariant: element.tokenVariant,
      }));

      expect(tokens).toEqual([
        {
          content: 'D2', type: 'chord', weight: 700, tokenVariant: undefined,
        },
        {
          content: '/', type: 'rhythm-symbol', weight: 500, tokenVariant: 'continuation',
        },
        {
          content: 'x', type: 'rhythm-symbol', weight: 700, tokenVariant: 'mute',
        },
        {
          content: '|', type: 'barline', weight: 500, tokenVariant: 'single',
        },
        {
          content: ':||', type: 'barline', weight: 700, tokenVariant: 'repeat-end',
        },
        {
          content: '(6x)', type: 'instruction', weight: 700, tokenVariant: 'repeat-count',
        },
        {
          content: 'N.C.', type: 'no-chord', weight: 700, tokenVariant: 'marker',
        },
      ]);
    });

    it('does not process an explicitly classified non-chord token as a chord', () => {
      const { renderer } = createRenderer();
      renderer.initialize();
      const processChords = jest.spyOn(renderer as any, 'processChords').mockReturnValue('E#');
      const pair = new ChordLyricsPair(
        'F',
        '',
        '',
        null,
        false,
        { kind: 'instruction', variant: null },
      );
      const line = new Line();
      line.addItem(pair);

      (renderer as any).renderLineItems([{
        type: 'ChordLyricsPair',
        lineHeight: 20,
        items: [{ item: pair, width: 50, chordHeight: 10 }],
        line,
      }]);

      const { elements } = renderer as any;
      expect(elements).toEqual(expect.arrayContaining([
        expect.objectContaining({ content: 'F', type: 'instruction' }),
      ]));
      expect(processChords).not.toHaveBeenCalled();
    });

    it('passes the contextual chord object through positioned rendering', () => {
      const { renderer } = createRenderer();
      renderer.initialize();
      const source = Chord.parseOrFail('Ebdim7');
      const chord = source.set({ root: source.root?.respellAsScaleDegree('Em', 7) });
      const pair = new ChordLyricsPair('D#dim7', 'home', '', chord);
      const line = new Line();
      line.addItem(pair);

      (renderer as any).renderLines([{
        type: 'ChordLyricsPair',
        lineHeight: 20,
        items: [{ item: pair, width: 50, chordHeight: 10 }],
        line,
      }]);

      expect(mockRenderChord).toHaveBeenCalledWith(chord);
      expect(chord.root?.contextualSpelling).toBe(true);
    });

    it('delegates measurements and calculates chord baseline', () => {
      const { renderer, doc } = createRenderer();
      const font = renderer.getFontConfiguration('text');
      const result = (renderer as any).measureText('Measure', font);
      expect(doc.getTextDimensions).toHaveBeenCalledWith('Measure', font);
      expect(result).toEqual({ width: expect.any(Number), height: expect.any(Number) });

      const items = [
        { item: new ChordLyricsPair('C', 'Lyric'), width: 50, chordHeight: 12 },
        { item: new ChordLyricsPair('G', 'Word'), width: 40, chordHeight: 16 },
      ];
      const baseline = (renderer as any).calculateChordBaseline(100, items, 'C');
      const chordHeight = (renderer as any).measureText('C', renderer.getFontConfiguration('chord')).height;
      expect(baseline).toBe(100 + 16 - chordHeight);
    });

    it('shifts chord baselines down to reserve raised-part ascent', () => {
      const { renderer } = createRenderer();
      const pair = new ChordLyricsPair('Cmaj7', 'Lyric');
      const items = [{
        item: pair,
        width: 50,
        chordHeight: 20,
        chordBaselineHeight: 14,
      }];

      const baseline = (renderer as any).calculateChordBaseline(100, items, 'Cmaj7', 14);
      const offsets = (renderer as any).calculateChordLyricYOffsets(items, 100);

      expect(baseline).toBe(106);
      expect(offsets.lyricsYOffset).toBe(100 + 20 + (renderer as any).getChordLyricSpacing());
    });

    it('renders configured raised extension spans', () => {
      const { renderer, doc } = createRenderer({
        chordRendering: { extensions: { baselineShiftRatio: 0.35, fontSizeRatio: 0.7 } },
      });
      const style = renderer.getFontConfiguration('chord');

      const htmlElement = drawSingleElement(renderer, doc, {
        x: 10,
        y: 20,
        width: 40,
        height: 13,
        content: 'Cmaj7/E',
        type: 'chord',
        style,
        page: 1,
        column: 1,
      });
      expect(htmlElement.className).toContain('chord');
      expect(htmlElement.children.map(({ textContent }) => textContent)).toEqual(['C', 'maj', '7', '/E']);
      expect(htmlElement.children[2].className).toContain('chord-extension');
      expect(htmlElement.children[2].style).toMatchObject({
        fontSize: `${style.size * 0.7}px`,
        position: 'relative',
        top: `${-style.size * 0.35}px`,
      });
    });

    it('aligns adjacent roots while reserving space for a lowered chord part', () => {
      const { renderer } = createRenderer();
      const items = [
        {
          item: new ChordLyricsPair('Cm7', 'Lyric'),
          chordAscent: 0,
          chordBaselineHeight: 14.4,
          chordHeight: 19.2,
        },
        {
          item: new ChordLyricsPair('C', 'Word'),
          chordAscent: 0,
          chordBaselineHeight: 14.4,
          chordHeight: 14.4,
        },
      ];

      const styledBaseline = (renderer as any).calculateChordBaseline(100, items, 'Cm7', 14.4);
      const plainBaseline = (renderer as any).calculateChordBaseline(100, items, 'C', 14.4);
      const offsets = (renderer as any).calculateChordLyricYOffsets(items, 100);

      expect(styledBaseline).toBe(100);
      expect(plainBaseline).toBe(100);
      expect(offsets.lyricsYOffset).toBe(100 + 19.2 + (renderer as any).getChordLyricSpacing());
    });

    it('aligns adjacent roots when an unshifted chord part is larger', () => {
      const { renderer } = createRenderer();
      const items = [
        {
          item: new ChordLyricsPair('Cm', 'Lyric'),
          chordAscent: 14.4,
          chordBaselineHeight: 14.4,
          chordHeight: 28.8,
        },
        {
          item: new ChordLyricsPair('C', 'Word'),
          chordAscent: 0,
          chordBaselineHeight: 14.4,
          chordHeight: 14.4,
        },
      ];

      const styledBaseline = (renderer as any).calculateChordBaseline(100, items, 'Cm', 14.4);
      const plainBaseline = (renderer as any).calculateChordBaseline(100, items, 'C', 14.4);

      expect(styledBaseline).toBe(114.4);
      expect(plainBaseline).toBe(114.4);
    });

    it('renders independently styled quality and extension spans', () => {
      const { renderer, doc } = createRenderer({
        chordRendering: {
          quality: { font: { weight: 500 }, fontSizeRatio: 0.84 },
          extensions: { baselineShiftRatio: 0.35, fontSizeRatio: 0.7 },
        },
        normalizeChordSuffix: false,
      });
      const style = renderer.getFontConfiguration('chord');

      const htmlElement = drawSingleElement(renderer, doc, {
        x: 10,
        y: 20,
        width: 40,
        height: 13,
        content: 'Cmaj7',
        type: 'chord',
        style,
        page: 1,
        column: 1,
      });
      expect(htmlElement.children.map(({ textContent }) => textContent)).toEqual(['C', 'maj', '7']);
      expect(htmlElement.children[1].className).toContain('chord-quality');
      expect(htmlElement.children[1].style).toMatchObject({
        fontSize: `${style.size * 0.84}px`,
        fontStyle: 'normal',
        fontWeight: 500,
      });
      expect(htmlElement.children[2].className).toContain('chord-extensions');
      expect(htmlElement.children[2].style).toMatchObject({
        fontSize: `${style.size * 0.7}px`,
        position: 'relative',
        top: `${-style.size * 0.35}px`,
      });
    });

    it('resets inherited bold styling for a normal quality face', () => {
      const { renderer, doc } = createRenderer({
        chordRendering: { quality: { font: { style: 'normal' } } },
      });
      const style = renderer.getFontConfiguration('chord');

      const htmlElement = drawSingleElement(renderer, doc, {
        x: 10, y: 20, width: 40, height: 13, content: 'Cm7', type: 'chord', style, page: 1, column: 1,
      });
      expect(htmlElement.children[1].style).toMatchObject({
        fontStyle: 'normal',
        fontWeight: 'normal',
      });
    });

    it('finalizes rendering across multiple pages', () => {
      const { renderer, doc } = createRenderer();

      (renderer as any).elements = [
        {
          x: 10,
          y: 20,
          width: 30,
          height: 10,
          content: 'A',
          type: 'lyrics',
          page: 1,
          column: 1,
          style: renderer.getFontConfiguration('text'),
        },
        {
          x: 15,
          y: 25,
          width: 30,
          height: 10,
          content: 'B',
          type: 'lyrics',
          page: 2,
          column: 1,
          style: renderer.getFontConfiguration('text'),
        },
      ];

      (renderer as any).currentPage = 2;
      doc.totalPages = 1;

      (renderer as any).finalizeRendering();
      drawPlanned(renderer);

      expect(doc.createPage).toHaveBeenCalledTimes(1);
      expect(doc.totalPages).toBe(2);
    });
  });

  describe('layout content', () => {
    it('uses the fitted column bounds for header and footer content', () => {
      const { renderer, doc, config } = createAdaptiveRenderer();
      renderer.setContentFrame(2);
      config.layout.header = {
        height: 40,
        content: [{
          type: 'text',
          value: 'Title',
          style: {
            name: 'Arial', style: 'bold', size: 16, color: '#000000',
          },
          position: { x: 'left', y: 0 },
        }],
      };
      config.layout.footer = {
        height: 20,
        content: [{
          type: 'line',
          style: { width: 1, color: '#000000' },
          position: { x: 0, y: 0, width: 'auto' },
        }],
      };

      (renderer as any).renderHeadersAndFooters();
      drawPlanned(renderer);

      const title = doc.addedElements.find(({ element }) => element.textContent === 'Title');
      const line = doc.addedElements.find(({ element }) => element.className === 'test-line');
      expect(title?.x).toBe(48);
      expect(line?.x).toBe(48);
      expect(line?.element.style.width).toBe('804px');
    });

    it('measures auto-height footer text within the fitted column width', () => {
      const { renderer, doc, config } = createAdaptiveRenderer();
      const style = {
        name: 'Arial', style: 'normal', size: 10, color: '#000000',
      } as const;
      config.layout.footer = {
        height: 'auto',
        content: [{
          type: 'text',
          value: 'Footer content that can wrap',
          style,
          position: { x: 'left', y: 0 },
        }],
      };
      renderer.setContentFrame(2);

      (renderer as any).getFooterHeightForPage(1, 1);

      expect(doc.splitTextToSize).toHaveBeenCalledWith(
        'Footer content that can wrap',
        804,
        style,
      );
    });

    it('renders headers and footers with metadata-aware conditions', () => {
      const headerContent: LayoutContentItemWithText[] = [
        {
          type: 'text',
          value: 'Header text',
          style: {
            name: 'HeaderFont',
            style: 'normal',
            size: 14,
            color: '#000000',
          },
          position: {
            x: 'center',
            y: 10,
          },
          condition: { key: 'page', equals: '1' } as any,
        },
      ];

      const footerContent: LayoutContentItemWithLine[] = [
        {
          type: 'line',
          style: { width: 2, dash: [], color: '#333333' },
          position: {
            x: 0,
            y: 5,
            width: 'auto',
            height: 1,
          },
        },
      ];

      const { renderer, doc, song } = createRenderer({
        layout: {
          ...measuredHtmlSpecificDefaults.layout,
          header: {
            height: 45,
            content: headerContent,
          },
          footer: {
            height: 30,
            content: footerContent as any,
          },
        } as any,
      });

      doc.pages = [new MockElement('div'), new MockElement('div')];
      doc.totalPages = 2;
      (renderer as any).pageCount = 2;

      (renderer as any).renderHeadersAndFooters();
      drawPlanned(renderer);

      expect(doc.setPage).toHaveBeenCalledWith(2);
      expect(doc.addElement).toHaveBeenCalled();
      expect(conditionCalls[0].metadata.page).toBe(1);
      expect(conditionCalls[1].metadata.page).toBe(2);
      expect(conditionCalls[0].metadata.pages).toBe(doc.totalPages);
      expect(conditionCalls[0].metadata.capoKey).toBeDefined();
      expect(song.metadata.getSingle('key')).toBe('C');
    });

    it('uses page-specific auto header height for content start', () => {
      const firstPageRule = { page: { first: true } };
      const laterPageRule = { page: { greater_than: 1 } };
      const { renderer, config } = createRenderer({
        layout: {
          header: {
            height: 'auto',
            content: [
              {
                type: 'text',
                value: 'Large first page title',
                style: {
                  name: 'Arial', style: 'bold', size: 20, color: '#000000',
                },
                position: {
                  x: 'left', y: 0, height: 64,
                },
                condition: firstPageRule,
              },
              {
                type: 'text',
                value: 'Small running title',
                style: {
                  name: 'Arial', style: 'normal', size: 10, color: '#000000',
                },
                position: {
                  x: 'left', y: 0, height: 18,
                },
                condition: laterPageRule,
              },
            ],
          },
        } as any,
      });

      ConditionMock.mockImplementation((rule: any, metadata: Record<string, any>) => ({
        evaluate: () => {
          if (rule === firstPageRule) return metadata.page === 1;
          if (rule === laterPageRule) return metadata.page > 1;
          return true;
        },
      }));

      (renderer as any).currentPage = 1;
      expect((renderer as any).getMinY()).toBe(config.layout.global.margins.top + 64);

      (renderer as any).currentPage = 2;
      expect((renderer as any).getMinY()).toBe(config.layout.global.margins.top + 18);
    });

    it('applies layout font styles to rendered header text', () => {
      const { renderer, doc } = createRenderer({
        layout: {
          ...measuredHtmlSpecificDefaults.layout,
          header: {
            height: 45,
            content: [
              {
                type: 'text',
                value: 'Styled header',
                style: {
                  name: 'Arial',
                  style: 'bold',
                  size: 14,
                  color: 120,
                  lineHeight: 1.4,
                },
                position: {
                  x: 'left',
                  y: 10,
                },
              },
            ],
          },
          footer: {
            height: 0,
            content: [],
          },
        } as any,
      });

      (renderer as any).renderHeadersAndFooters();
      drawPlanned(renderer);

      const headerElement = doc.addedElements[0].element;
      expect(headerElement.textContent).toBe('Styled header');
      expect(headerElement.style.fontFamily).toBe('Arial');
      expect(headerElement.style.fontSize).toBe('14px');
      expect(headerElement.style.fontWeight).toBe('bold');
      expect(headerElement.style.color).toBe('rgb(120, 120, 120)');
      expect(headerElement.style.lineHeight).toBe('1.4');
    });

    it('applies configured line styles to rendered layout lines', () => {
      const { renderer, doc } = createRenderer({
        layout: {
          ...measuredHtmlSpecificDefaults.layout,
          header: {
            height: 20,
            content: [
              {
                type: 'line',
                style: { width: 3, color: '#a1312d', dash: [4, 2] },
                position: {
                  x: 0,
                  y: 8,
                  width: 'auto',
                },
              },
            ],
          },
          footer: {
            height: 0,
            content: [],
          },
        } as any,
      });

      (renderer as any).renderHeadersAndFooters();
      drawPlanned(renderer);

      const lineElement = doc.addedElements[0].element;
      expect(lineElement.className).toBe('test-line');
      expect(lineElement.style.borderBottomWidth).toBe('3px');
      expect(lineElement.style.borderBottomStyle).toBe('dashed');
      expect(lineElement.style.borderBottomColor).toBe('#a1312d');
    });

    it('adds custom text classes, element styles, and right offsets for header badges', () => {
      const { renderer, doc } = createRenderer({
        layout: {
          ...measuredHtmlSpecificDefaults.layout,
          header: {
            height: 45,
            content: [
              {
                type: 'text',
                value: 'A',
                cssClass: 'measured-html-key-badge',
                elementStyle: {
                  width: '28px',
                  height: '28px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '999px',
                  backgroundColor: '#a1312d',
                },
                style: {
                  name: 'Arial',
                  style: 'bold',
                  size: 12,
                  color: '#ffffff',
                },
                position: {
                  x: 'right',
                  y: 4,
                  width: 28,
                  offsetX: -12,
                  clip: true,
                },
              },
            ],
          },
          footer: {
            height: 0,
            content: [],
          },
        } as any,
      });

      (renderer as any).renderHeadersAndFooters();
      drawPlanned(renderer);

      const badgeElement = doc.addedElements[0].element;
      expect(badgeElement.className.split(' ')).toContain('measured-html-key-badge');
      expect(badgeElement.style.backgroundColor).toBe('#a1312d');
      expect(badgeElement.style.borderRadius).toBe('999px');
      expect(doc.addedElements[0].x).toBe(515);
    });
  });

  describe('caching and metadata', () => {
    it('reuses cached dimensions until page size changes', () => {
      const { renderer, doc } = createRenderer();
      const buildSpy = jest.spyOn(renderer as any, 'buildDimensions');

      const firstDimensions = renderer.dimensions;
      const secondDimensions = renderer.dimensions;
      expect(firstDimensions).toBe(secondDimensions);
      expect(buildSpy).toHaveBeenCalledTimes(1);

      doc.pageSize.width = 620;
      const thirdDimensions = renderer.dimensions;
      expect(thirdDimensions).not.toBe(firstDimensions);
      expect(buildSpy).toHaveBeenCalledTimes(2);
    });

    it('merges extra metadata including capo information', () => {
      const { renderer } = createRenderer();
      (renderer as any).renderTime = 7.25;
      const metadata = (renderer as any).getExtraMetadata(2, 4);
      expect(metadata.page).toBe('2');
      expect(metadata.pages).toBe('4');
      expect(metadata.capoKey).toBeDefined();
      expect(metadata.renderTime).toBe('7.25');
    });
  });

  describe('title separator styling', () => {
    it('renders title separator without underline', () => {
      const { renderer } = createRenderer();
      const mockTag = {
        isSectionDelimiter: () => false,
        name: 'comment',
        value: ' > ',
        label: null,
        attributes: { __titleSeparator: 'true' },
      };

      // Call the private method directly
      (renderer as any).renderTagItem(
        mockTag,
        100,
        200,
        { column: 1, page: 1 },
      );

      const { elements } = renderer as any;
      const separatorElement = elements.find((el: any) => el.content === ' > ');

      expect(separatorElement).toBeDefined();
      expect(separatorElement.style.underline).toBe(false);
    });
  });
});
