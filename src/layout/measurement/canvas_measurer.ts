import { FontConfiguration } from '../../formatter/configuration';
import { cssFontWeightAndStyle } from './css_font';
import { BaseMeasurer, TextDimensions } from './measurer';

/**
 * A 2D canvas context. On the main thread this is usually a `CanvasRenderingContext2D`, in a web worker an
 * `OffscreenCanvasRenderingContext2D`.
 */
export type CanvasMeasurerContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface CanvasMeasurerOptions {
  /**
   * The 2D context to measure with. Leave it out to let the measurer make one: it uses `OffscreenCanvas` when
   * it exists, and a `<canvas>` element otherwise.
   */
  context?: CanvasMeasurerContext;
}

function globalValue(name: string): any {
  return (globalThis as any)[name];
}

function createContext(): CanvasMeasurerContext {
  const OffscreenCanvasClass = globalValue('OffscreenCanvas');
  if (typeof OffscreenCanvasClass === 'function') {
    const context = new OffscreenCanvasClass(1, 1).getContext('2d');
    if (context) return context;
  }

  const doc = globalValue('document');
  if (doc && typeof doc.createElement === 'function') {
    const context = doc.createElement('canvas').getContext('2d');
    if (context) return context;
  }

  throw new Error(
    'Canvas 2D context not available: pass a context, or run where OffscreenCanvas or document exists',
  );
}

/**
 * Puts quotes around a single font family name with spaces, so the canvas `font` value parses. A list of
 * families (with commas) or a name that already has quotes stays as it is.
 */
export function quoteFontFamily(name: string): string {
  const family = name.trim();
  if (family.includes(',') || /^["']/.test(family) || !/\s/.test(family)) return family;
  return `"${family.replace(/"/g, '\\"')}"`;
}

/**
 * Changes the case of text the way the CSS `text-transform` property does.
 */
export function applyTextTransform(text: string, textTransform?: string): string {
  switch (textTransform) {
    case 'uppercase':
      return text.toUpperCase();
    case 'lowercase':
      return text.toLowerCase();
    case 'capitalize':
      return text.replace(/(^|[\s\-/(["'])(\p{L})/gu, (_match, before, letter) => `${before}${letter.toUpperCase()}`);
    default:
      return text;
  }
}

/**
 * Turns a CSS `letter-spacing` value into pixels. `normal`, an empty value or a value we can't read gives 0.
 */
export function letterSpacingToPixels(letterSpacing: string | number | undefined, fontSize: number): number {
  if (typeof letterSpacing === 'number') return letterSpacing;
  if (!letterSpacing || letterSpacing === 'normal') return 0;

  const value = parseFloat(letterSpacing);
  if (Number.isNaN(value)) return 0;
  if (/r?em$/.test(letterSpacing.trim())) return value * fontSize;
  return value;
}

/**
 * Turns a font's `lineHeight` into pixels the way CSS does: a plain number multiplies the font size.
 * Without a line height the measurer uses 1, like {@link DomMeasurer}.
 */
export function lineHeightToPixels(lineHeight: number | string | undefined, fontSize: number): number {
  if (lineHeight === undefined || lineHeight === null || lineHeight === '') return fontSize;
  if (typeof lineHeight === 'number') return lineHeight * fontSize;

  const value = parseFloat(lineHeight);
  if (lineHeight === 'normal' || Number.isNaN(value)) return fontSize * 1.2;
  if (lineHeight.endsWith('px')) return value;
  if (lineHeight.endsWith('%')) return (value / 100) * fontSize;
  if (/r?em$/.test(lineHeight)) return value * fontSize;
  return value * fontSize;
}

/**
 * Measures text with a 2D canvas. It works on the main thread and in a web worker.
 *
 * The constructor picks a context in this order: the `context` option, a new `OffscreenCanvas` when it exists,
 * a new `<canvas>` element when `document` exists. Without any of these it throws.
 *
 * It measures like {@link DomMeasurer}: the height of a line is the font's `lineHeight` times its size (1 when
 * not set), `textTransform` changes the text before it is measured, `letterSpacing` adds to the width, and
 * kerning is on, as it is in HTML. Widths can still differ from the DOM by less than 1/64 px, because the browser
 * rounds the sizes of HTML boxes.
 *
 * In a web worker, add each font to `self.fonts` (a `FontFace` that has loaded) before you measure. If the font
 * is missing the canvas quietly falls back to another font, and every width is wrong.
 */
export class CanvasMeasurer extends BaseMeasurer {
  private context: CanvasMeasurerContext | null;

  private readonly supportsLetterSpacing: boolean;

  private letterSpacingPixels = 0;

  constructor(options: CanvasMeasurerOptions = {}) {
    super();
    this.context = options.context || createContext();
    this.supportsLetterSpacing = 'letterSpacing' in this.context;

    // With 'auto' the canvas leaves out some kerning that HTML text gets
    if ('fontKerning' in this.context) {
      this.context.fontKerning = 'normal';
    }
  }

  /**
   * Lets go of the canvas context. Calling it again does nothing. Measuring after this throws.
   */
  dispose(): void {
    this.context = null;
  }

  private getContext(): CanvasMeasurerContext {
    if (!this.context) {
      throw new Error('CanvasMeasurer has been disposed');
    }
    return this.context;
  }

  private setFont(fontConfig: FontConfiguration): void {
    const context = this.getContext();
    const { name, size, letterSpacing } = fontConfig;
    const { fontWeight, fontStyle } = cssFontWeightAndStyle(fontConfig);

    context.font = `${fontStyle} ${fontWeight} ${size}px ${quoteFontFamily(name)}`;
    this.letterSpacingPixels = letterSpacingToPixels(letterSpacing, size);

    if (this.supportsLetterSpacing) {
      (context as any).letterSpacing = `${this.letterSpacingPixels}px`;
    }
  }

  private measureLineWidth(text: string): number {
    const { width } = this.getContext().measureText(text);
    if (this.supportsLetterSpacing || this.letterSpacingPixels === 0) return width;
    return width + this.letterSpacingPixels * Array.from(text).length;
  }

  measureText(text: string, fontConfig: FontConfiguration): TextDimensions {
    if (!text) return { width: 0, height: 0 };

    this.setFont(fontConfig);
    const lines = applyTextTransform(text, fontConfig.textTransform).split(/\r\n|\r|\n/);
    const width = lines.reduce((max, line) => Math.max(max, this.measureLineWidth(line)), 0);
    const height = lines.length * lineHeightToPixels(fontConfig.lineHeight, fontConfig.size);

    return { width, height };
  }

  splitTextToSize(text: string, maxWidth: number, fontConfig: FontConfiguration): string[] {
    this.setFont(fontConfig);
    const { textTransform } = fontConfig;

    return this.splitTextWithMeasure(
      text,
      maxWidth,
      (value) => this.measureLineWidth(applyTextTransform(value, textTransform)),
    );
  }
}
