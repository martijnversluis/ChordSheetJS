/**
 * Checks that the package loads and lays out songs where there is no DOM, as in a web worker: `document` and
 * `window` are undefined, `self` is the global object, and `OffscreenCanvas` gives a fake 2D context. Any use of
 * `document` or `window` then throws a ReferenceError.
 */
describe('without a DOM', () => {
  const globalAny = globalThis as any;
  const saved: Record<string, PropertyDescriptor | undefined> = {};
  const guardedNames = ['document', 'window'];

  beforeAll(() => {
    guardedNames.forEach((name) => {
      saved[name] = Object.getOwnPropertyDescriptor(globalThis, name);
      delete globalAny[name];
    });

    saved.self = Object.getOwnPropertyDescriptor(globalThis, 'self');
    globalAny.self = globalThis;

    saved.OffscreenCanvas = Object.getOwnPropertyDescriptor(globalThis, 'OffscreenCanvas');
    globalAny.OffscreenCanvas = class FakeOffscreenCanvas {
      getContext() {
        return {
          font: '',
          letterSpacing: '0px',
          measureText: (text: string) => ({ width: text.length * 6 }),
        };
      }
    };
  });

  afterAll(() => {
    [...guardedNames, 'self', 'OffscreenCanvas'].forEach((name) => {
      if (saved[name]) {
        Object.defineProperty(globalThis, name, saved[name]!);
      } else {
        delete globalAny[name];
      }
    });
  });

  it('imports the package, lays out a song and makes a PDF', () => {
    expect(typeof globalAny.document).toBe('undefined');
    expect(typeof globalAny.window).toBe('undefined');

    jest.isolateModules(() => {
      // eslint-disable-next-line global-require, @typescript-eslint/no-require-imports
      const chordsheetjs = require('../src/index');
      // eslint-disable-next-line global-require, @typescript-eslint/no-require-imports
      const { PdfFormatter } = require('../src/pdf');

      const song = new chordsheetjs.ChordProParser().parse([
        '{title: Worker Song}',
        '{key: G}',
        '{start_of_verse: Verse 1}',
        '[G]Hello in a [D/F#]worker, [Em7]no DOM [C]here',
        '{end_of_verse}',
        '{comment: Chorus}',
        '[C]Sing it [G]again',
      ].join('\n'));

      const measurer = new chordsheetjs.CanvasMeasurer();
      const layout = chordsheetjs.computeMeasuredHtmlLayout(song, {
        measurer,
        configuration: {
          pageSize: { width: 800, height: 600 },
          layout: { global: { contentWidth: 'fit-columns' }, footer: { height: 'auto', content: [] } },
        },
      });
      measurer.dispose();

      expect(layout.paragraphs.length).toBeGreaterThan(0);
      expect(structuredClone(layout)).toEqual(layout);

      const pdfFormatter = new PdfFormatter();
      pdfFormatter.format(song);
      expect(pdfFormatter.configuration).toBeDefined();
    });
  });
});
