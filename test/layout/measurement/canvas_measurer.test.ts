import { CanvasMeasurer } from '../../../src/layout/measurement/canvas_measurer';
import { FontConfiguration } from '../../../src/formatter/configuration';

interface MockTextMetrics {
  width: number;
  fontBoundingBoxAscent?: number;
  fontBoundingBoxDescent?: number;
  actualBoundingBoxAscent?: number;
  actualBoundingBoxDescent?: number;
}

interface MockCanvasRenderingContext2D {
  font: string;
  fontKerning: string;
  letterSpacing: string;
  measureText: jest.Mock<MockTextMetrics, [string]>;
}

interface MockCanvasElement {
  getContext: jest.Mock<MockCanvasRenderingContext2D | null, [string]>;
}

interface MockDocument {
  createElement: jest.Mock<MockCanvasElement, [string]>;
}

const CHAR_WIDTH = 10;
const SPACE_WIDTH = 5;

let metricsMode: 'font' | 'actual' | 'fallback';
let metricsValues: {
  fontAscent: number;
  fontDescent: number;
  actualAscent: number;
  actualDescent: number;
};
let mockContext: MockCanvasRenderingContext2D;
let mockCanvasElement: MockCanvasElement;
let mockDocument: MockDocument;
let shouldReturnContext: boolean;

const computeCharWidth = (char: string): number => (char === ' ' ? SPACE_WIDTH : CHAR_WIDTH);

const computeTextWidth = (text: string, letterSpacing = '0px'): number => {
  if (!text) return 0;
  const spacingValue = parseFloat(letterSpacing) || 0;
  const characters = Array.from(text);
  const baseWidth = characters.reduce((acc, char) => acc + computeCharWidth(char), 0);
  return baseWidth + spacingValue * characters.length;
};

const createMockContext = (): MockCanvasRenderingContext2D => ({
  font: '',
  fontKerning: 'auto',
  letterSpacing: '0px',
  measureText: jest.fn((text: string) => {
    const width = computeTextWidth(text, mockContext.letterSpacing);
    if (metricsMode === 'font') {
      return {
        width,
        fontBoundingBoxAscent: metricsValues.fontAscent,
        fontBoundingBoxDescent: metricsValues.fontDescent,
        actualBoundingBoxAscent: metricsValues.actualAscent,
        actualBoundingBoxDescent: metricsValues.actualDescent,
      };
    }
    if (metricsMode === 'actual') {
      return {
        width,
        actualBoundingBoxAscent: metricsValues.actualAscent,
        actualBoundingBoxDescent: metricsValues.actualDescent,
      };
    }
    return { width };
  }),
});

const createMockCanvasElement = (): MockCanvasElement => ({
  getContext: jest.fn((type: string) => (type === '2d' && shouldReturnContext ? mockContext : null)),
});

const createFontConfig = (overrides: Partial<FontConfiguration> = {}): FontConfiguration => ({
  name: 'Helvetica',
  style: 'normal',
  size: 12,
  color: '#000000',
  ...overrides,
});

const getMockContext = (): MockCanvasRenderingContext2D => mockContext;

describe('CanvasMeasurer', () => {
  const globalAny = globalThis as any;
  const prevDoc = globalAny.document;
  const prevOffscreenCanvas = globalAny.OffscreenCanvas;

  beforeEach(() => {
    metricsMode = 'font';
    metricsValues = {
      fontAscent: 10,
      fontDescent: 3,
      actualAscent: 9,
      actualDescent: 2,
    };
    mockContext = createMockContext();
    shouldReturnContext = true;
    mockCanvasElement = createMockCanvasElement();
    mockDocument = {
      createElement: jest.fn((tag: string) => {
        if (tag !== 'canvas') {
          throw new Error(`Unsupported tag: ${tag}`);
        }
        mockCanvasElement = createMockCanvasElement();
        return mockCanvasElement;
      }),
    };
    globalAny.document = mockDocument;
    delete globalAny.OffscreenCanvas;
  });

  afterAll(() => {
    if (prevDoc === undefined) {
      delete globalAny.document;
    } else {
      globalAny.document = prevDoc;
    }
    if (prevOffscreenCanvas === undefined) {
      delete globalAny.OffscreenCanvas;
    } else {
      globalAny.OffscreenCanvas = prevOffscreenCanvas;
    }
  });

  describe('constructor', () => {
    it('uses the context it is given', () => {
      const offscreen = jest.fn();
      globalAny.OffscreenCanvas = offscreen;

      const measurer = new CanvasMeasurer({ context: mockContext as any });
      measurer.measureText('Hi', createFontConfig());

      expect(offscreen).not.toHaveBeenCalled();
      expect(mockDocument.createElement).not.toHaveBeenCalled();
      expect(mockContext.measureText).toHaveBeenCalledWith('Hi');
    });

    it('prefers OffscreenCanvas over a canvas element', () => {
      const getContext = jest.fn(() => mockContext);
      const offscreen = jest.fn(() => ({ getContext }));
      globalAny.OffscreenCanvas = offscreen;

      // eslint-disable-next-line no-new
      new CanvasMeasurer();

      expect(offscreen).toHaveBeenCalledWith(1, 1);
      expect(getContext).toHaveBeenCalledWith('2d');
      expect(mockDocument.createElement).not.toHaveBeenCalled();
    });

    it('works without document when OffscreenCanvas exists', () => {
      delete globalAny.document;
      globalAny.OffscreenCanvas = jest.fn(() => ({ getContext: () => mockContext }));

      expect(new CanvasMeasurer().measureTextWidth('Hello', createFontConfig())).toBe(computeTextWidth('Hello'));
    });

    it('falls back to a canvas element without OffscreenCanvas', () => {
      const measurer = new CanvasMeasurer();
      expect(measurer).toBeInstanceOf(CanvasMeasurer);
      expect(mockDocument.createElement).toHaveBeenCalledWith('canvas');
      expect(mockCanvasElement.getContext).toHaveBeenCalledWith('2d');
    });

    it('throws a clear error without OffscreenCanvas and document', () => {
      delete globalAny.document;

      expect(() => new CanvasMeasurer()).toThrow('Canvas 2D context not available');
    });

    it('turns kerning on, like HTML text', () => {
      // eslint-disable-next-line no-new
      new CanvasMeasurer();

      expect(getMockContext().fontKerning).toBe('normal');
    });

    it('throws an error when the 2D context is not available', () => {
      shouldReturnContext = false;
      mockCanvasElement = createMockCanvasElement();
      (mockDocument.createElement as jest.Mock).mockImplementation(() => mockCanvasElement);

      expect(() => new CanvasMeasurer()).toThrow('Canvas 2D context not available');
    });
  });

  describe('dispose', () => {
    it('can be called more than once', () => {
      const measurer = new CanvasMeasurer();

      expect(() => {
        measurer.dispose();
        measurer.dispose();
      }).not.toThrow();
    });

    it('refuses to measure afterwards', () => {
      const measurer = new CanvasMeasurer();
      measurer.dispose();

      expect(() => measurer.measureText('Hi', createFontConfig())).toThrow('disposed');
    });
  });

  describe('measureText', () => {
    it('measures width and takes the height from the line height', () => {
      const measurer = new CanvasMeasurer();

      const result = measurer.measureText('Hello', createFontConfig({ size: 12, lineHeight: 1.5 }));

      expect(result.width).toBe(computeTextWidth('Hello'));
      expect(result.height).toBe(18);
    });

    it('uses a line height of 1 when none is set, like DomMeasurer', () => {
      const measurer = new CanvasMeasurer();

      expect(measurer.measureText('Hello', createFontConfig({ size: 12 })).height).toBe(12);
    });

    it('ignores the font bounding box', () => {
      const measurer = new CanvasMeasurer();
      metricsValues = {
        fontAscent: 30, fontDescent: 30, actualAscent: 9, actualDescent: 2,
      };

      expect(measurer.measureText('Test', createFontConfig({ size: 10 })).height).toBe(10);
    });

    it('measures nothing for an empty string', () => {
      const measurer = new CanvasMeasurer();

      expect(measurer.measureText('', createFontConfig())).toEqual({ width: 0, height: 0 });
    });

    it('measures each line of text with line breaks', () => {
      const measurer = new CanvasMeasurer();

      const result = measurer.measureText('Hi\nHello', createFontConfig({ size: 10 }));

      expect(result.width).toBe(computeTextWidth('Hello'));
      expect(result.height).toBe(20);
    });

    it('applies font configuration to context', () => {
      const measurer = new CanvasMeasurer();

      measurer.measureText('Test', createFontConfig({
        name: 'Times',
        size: 18,
        style: 'italic',
        weight: 'bold',
      }));

      expect(getMockContext().font).toBe('italic bold 18px Times');
    });

    it('reads a bold style as the weight, the way the HTML is drawn', () => {
      const measurer = new CanvasMeasurer();

      measurer.measureText('Test', createFontConfig({ style: 'bold' }));
      expect(getMockContext().font).toBe('normal bold 12px Helvetica');

      measurer.measureText('Test', createFontConfig({ style: 'bolditalic' }));
      expect(getMockContext().font).toBe('italic bold 12px Helvetica');

      measurer.measureText('Test', createFontConfig({ style: 'bold', weight: 700 }));
      expect(getMockContext().font).toBe('normal 700 12px Helvetica');
    });

    it('quotes a single family name with spaces', () => {
      const measurer = new CanvasMeasurer();

      measurer.measureText('Test', createFontConfig({ name: 'Open Sans' }));

      expect(getMockContext().font).toBe('normal normal 12px "Open Sans"');
    });

    it('leaves a font list as it is', () => {
      const measurer = new CanvasMeasurer();

      measurer.measureText('Test', createFontConfig({ name: 'Open Sans, Arial, sans-serif' }));

      expect(getMockContext().font).toBe('normal normal 12px Open Sans, Arial, sans-serif');
    });

    it.each([
      ['uppercase', 'hello world', 'HELLO WORLD'],
      ['lowercase', 'Hello World', 'hello world'],
      ['capitalize', 'hello big world', 'Hello Big World'],
      ['none', 'Hello', 'Hello'],
    ])('applies textTransform %s before measuring', (textTransform, text, measured) => {
      const measurer = new CanvasMeasurer();

      measurer.measureText(text, createFontConfig({ textTransform }));

      expect(mockContext.measureText).toHaveBeenCalledWith(measured);
    });

    it('sets letter spacing on a context that supports it', () => {
      const measurer = new CanvasMeasurer();

      const { width } = measurer.measureText('Test', createFontConfig({ letterSpacing: '2px' }));

      expect(getMockContext().letterSpacing).toBe('2px');
      expect(width).toBe(computeTextWidth('Test') + 8);
    });

    it('turns em letter spacing into px', () => {
      const measurer = new CanvasMeasurer();

      measurer.measureText('Test', createFontConfig({ size: 20, letterSpacing: '0.1em' }));

      expect(getMockContext().letterSpacing).toBe('2px');
    });

    it('resets letter spacing for a font without it', () => {
      const measurer = new CanvasMeasurer();

      measurer.measureText('Test', createFontConfig({ letterSpacing: '2px' }));
      const { width } = measurer.measureText('Test', createFontConfig());

      expect(getMockContext().letterSpacing).toBe('0px');
      expect(width).toBe(computeTextWidth('Test'));
    });

    it('adds spacing for each character when the context has no letterSpacing', () => {
      const context = {
        font: '',
        measureText: jest.fn((text: string) => ({ width: computeTextWidth(text) })),
      };
      const measurer = new CanvasMeasurer({ context: context as any });

      const { width } = measurer.measureText('Test', createFontConfig({ letterSpacing: '1.5px' }));

      expect(width).toBe(computeTextWidth('Test') + 6);
      expect('letterSpacing' in context).toBe(false);
    });

    it('handles special characters with diacritics', () => {
      const measurer = new CanvasMeasurer();

      expect(measurer.measureText('Ñoño', createFontConfig()).width).toBe(computeTextWidth('Ñoño'));
    });

    it('handles unicode characters', () => {
      const measurer = new CanvasMeasurer();

      expect(measurer.measureText('日本語', createFontConfig()).width).toBe(computeTextWidth('日本語'));
    });
  });

  describe('measureTextWidth', () => {
    it('returns width from measureText', () => {
      const measurer = new CanvasMeasurer();

      expect(measurer.measureTextWidth('Hello', createFontConfig())).toBe(computeTextWidth('Hello'));
    });

    it('handles empty string', () => {
      const measurer = new CanvasMeasurer();

      expect(measurer.measureTextWidth('', createFontConfig())).toBe(0);
    });
  });

  describe('measureTextHeight', () => {
    it('is the same for every text in one font', () => {
      const measurer = new CanvasMeasurer();
      const fontConfig = createFontConfig({ lineHeight: 1.2 });

      expect(measurer.measureTextHeight('A', fontConfig)).toBeCloseTo(14.4);
      expect(measurer.measureTextHeight('Z', fontConfig)).toBeCloseTo(14.4);
    });
  });

  describe('splitTextToSize', () => {
    it('returns empty array for empty string', () => {
      const measurer = new CanvasMeasurer();
      const fontConfig = createFontConfig();

      const lines = measurer.splitTextToSize('', 100, fontConfig);

      expect(lines).toEqual([]);
    });

    it('returns empty array for null text', () => {
      const measurer = new CanvasMeasurer();
      const fontConfig = createFontConfig();

      const lines = measurer.splitTextToSize(null as unknown as string, 100, fontConfig);

      expect(lines).toEqual([]);
    });

    it('returns single line when text fits', () => {
      const measurer = new CanvasMeasurer();
      const fontConfig = createFontConfig();

      const lines = measurer.splitTextToSize('Hello', 100, fontConfig);

      expect(lines).toEqual(['Hello']);
    });

    it('splits text by words when exceeding maxWidth', () => {
      const measurer = new CanvasMeasurer();
      const fontConfig = createFontConfig();

      const lines = measurer.splitTextToSize('Hello world test', 60, fontConfig);

      expect(lines.length).toBeGreaterThan(1);
      lines.forEach((line) => {
        expect(computeTextWidth(line)).toBeLessThanOrEqual(60);
      });
      expect(lines.join(' ')).toBe('Hello world test');
    });

    it('wraps by the transformed width', () => {
      const measurer = new CanvasMeasurer();

      measurer.splitTextToSize('ab cd', 100, createFontConfig({ textTransform: 'uppercase' }));

      expect(mockContext.measureText).toHaveBeenCalledWith('AB CD');
    });

    it('splits long word by characters', () => {
      const measurer = new CanvasMeasurer();
      const fontConfig = createFontConfig();

      const text = 'Supercalifragilisticexpialidocious';
      const lines = measurer.splitTextToSize(text, 50, fontConfig);

      expect(lines.length).toBeGreaterThan(1);
      expect(lines.join('')).toBe(text);
      lines.slice(0, -1).forEach((line) => {
        expect(computeTextWidth(line)).toBeLessThanOrEqual(50);
      });
    });

    it('handles single character that exceeds maxWidth', () => {
      const measurer = new CanvasMeasurer();
      const fontConfig = createFontConfig();

      const lines = measurer.splitTextToSize('W', 5, fontConfig);

      expect(lines).toEqual(['W']);
    });

    it('preserves empty lines from line breaks', () => {
      const measurer = new CanvasMeasurer();
      const fontConfig = createFontConfig();

      const lines = measurer.splitTextToSize('Line1\n\nLine3', 100, fontConfig);

      expect(lines).toEqual(['Line1', '', 'Line3']);
    });

    it('handles multiple line breaks', () => {
      const measurer = new CanvasMeasurer();
      const fontConfig = createFontConfig();

      const lines = measurer.splitTextToSize('A\nB\nC', 100, fontConfig);

      expect(lines).toEqual(['A', 'B', 'C']);
    });

    it('handles Windows line breaks', () => {
      const measurer = new CanvasMeasurer();
      const fontConfig = createFontConfig();

      const lines = measurer.splitTextToSize('Line1\r\nLine2', 100, fontConfig);

      expect(lines).toEqual(['Line1', 'Line2']);
    });

    it('splits paragraph with multiple words and line breaks', () => {
      const measurer = new CanvasMeasurer();
      const fontConfig = createFontConfig();

      const text = 'First line\nSecond line with more words';
      const lines = measurer.splitTextToSize(text, 60, fontConfig);

      expect(lines.length).toBeGreaterThan(2);
      expect(lines.join(' ')).toBe('First line Second line with more words');
      lines.forEach((line) => {
        expect(computeTextWidth(line)).toBeLessThanOrEqual(60);
      });
    });

    it('handles text with only spaces', () => {
      const measurer = new CanvasMeasurer();
      const fontConfig = createFontConfig();

      const lines = measurer.splitTextToSize('   ', 100, fontConfig);

      expect(lines.length).toBeLessThanOrEqual(1);
      expect(lines[0] ?? '   ').toBe('   ');
    });

    it('handles mixed content with special characters', () => {
      const measurer = new CanvasMeasurer();
      const fontConfig = createFontConfig();
      const text = 'Hello! How are you?';
      const maxWidth = computeTextWidth('Hello! How');

      const lines = measurer.splitTextToSize(text, maxWidth, fontConfig);

      expect(lines.join(' ')).toBe(text);
      lines.forEach((line) => {
        expect(computeTextWidth(line)).toBeLessThanOrEqual(maxWidth);
      });
    });

    it('exact fit scenario', () => {
      const measurer = new CanvasMeasurer();
      const fontConfig = createFontConfig();
      const text = 'Hello world';
      const maxWidth = computeTextWidth(text);

      const lines = measurer.splitTextToSize(text, maxWidth, fontConfig);

      expect(lines).toEqual(['Hello world']);
    });

    it('boundary case - one pixel over', () => {
      const measurer = new CanvasMeasurer();
      const fontConfig = createFontConfig();
      const text = 'Hello world';
      const maxWidth = computeTextWidth(text) - 1;

      const lines = measurer.splitTextToSize(text, maxWidth, fontConfig);

      expect(lines.length).toBeGreaterThan(1);
      lines.forEach((line) => {
        expect(computeTextWidth(line)).toBeLessThanOrEqual(maxWidth + 1);
      });
    });
  });
});
