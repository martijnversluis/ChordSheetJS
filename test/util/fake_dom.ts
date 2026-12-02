/* eslint-disable max-classes-per-file */

/**
 * A small DOM for tests that run in Node. It builds elements, writes them out with `outerHTML`, and measures
 * text in `getBoundingClientRect` with fixed character widths, so a {@link DomMeasurer} works on it.
 */

function kebabCase(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function escapeText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttribute(text: string): string {
  return escapeText(text).replace(/"/g, '&quot;');
}

function createStyle(): Record<string, any> {
  const values = new Map<string, string>();

  return new Proxy({} as Record<string, any>, {
    set(_target, property: string, value) {
      if (value === undefined || value === null || value === '') {
        values.delete(property);
      } else {
        values.set(property, String(value));
      }
      return true;
    },
    get(_target, property: string) {
      if (property === 'cssText') {
        return Array.from(values.entries()).map(([key, value]) => `${kebabCase(key)}: ${value};`).join(' ');
      }
      return values.get(property) ?? '';
    },
  });
}

export class FakeText {
  parentNode: FakeElement | null = null;

  constructor(public data: string) {}

  get textContent(): string {
    return this.data;
  }

  get outerHTML(): string {
    return escapeText(this.data);
  }
}

type FakeNode = FakeElement | FakeText;

function charWidth(char: string): number {
  if (char === ' ') return 3;
  const code = char.codePointAt(0) || 0;
  return 4 + (code % 5);
}

function applyTextTransform(text: string, transform: string): string {
  if (transform === 'uppercase') return text.toUpperCase();
  if (transform === 'lowercase') return text.toLowerCase();
  if (transform === 'capitalize') {
    return text.replace(/(^|\s)(\S)/g, (_m, before, letter) => before + letter.toUpperCase());
  }
  return text;
}

/**
 * The width a fake browser gives to text in a font: fixed widths per character, scaled by size and weight.
 */
export function fakeTextWidth(
  text: string,
  font: { size: number; weight?: string | number; letterSpacing?: string; textTransform?: string },
): number {
  const transformed = applyTextTransform(text, font.textTransform || 'none');
  const bold = font.weight === 'bold' || Number(font.weight) >= 600;
  const chars = Array.from(transformed);
  const base = chars.reduce((sum, char) => sum + charWidth(char), 0) * (font.size / 10) * (bold ? 1.1 : 1);
  const spacing = parseFloat(font.letterSpacing || '') || 0;
  return base + spacing * chars.length;
}

export class FakeElement {
  childNodes: FakeNode[] = [];

  parentNode: FakeElement | null = null;

  style = createStyle();

  className = '';

  src = '';

  readonly tagName: string;

  classList = {
    add: (...classes: string[]) => {
      const current = this.className.split(' ').filter(Boolean);
      classes.forEach((cls) => {
        if (!current.includes(cls)) current.push(cls);
      });
      this.className = current.join(' ');
    },
    contains: (cls: string) => this.className.split(' ').includes(cls),
  };

  constructor(tagName: string) {
    this.tagName = tagName.toLowerCase();
  }

  get children(): FakeElement[] {
    return this.childNodes.filter((node): node is FakeElement => node instanceof FakeElement);
  }

  get firstChild(): FakeNode | null {
    return this.childNodes[0] || null;
  }

  get textContent(): string {
    return this.childNodes.map((node) => node.textContent).join('');
  }

  set textContent(value: string) {
    this.childNodes.forEach((node) => {
      // eslint-disable-next-line no-param-reassign
      node.parentNode = null;
    });
    this.childNodes = [];
    if (value !== '' && value !== null && value !== undefined) {
      this.appendChild(new FakeText(String(value)));
    }
  }

  appendChild<T extends FakeNode>(node: T): T {
    if (node.parentNode) node.parentNode.removeChild(node);
    // eslint-disable-next-line no-param-reassign
    node.parentNode = this;
    this.childNodes.push(node);
    return node;
  }

  removeChild<T extends FakeNode>(node: T): T {
    this.childNodes = this.childNodes.filter((child) => child !== node);
    // eslint-disable-next-line no-param-reassign
    node.parentNode = null;
    return node;
  }

  get outerHTML(): string {
    const attributes: string[] = [];
    if (this.className) attributes.push(`class="${escapeAttribute(this.className)}"`);
    if (this.src) attributes.push(`src="${escapeAttribute(this.src)}"`);
    const { cssText } = this.style;
    if (cssText) attributes.push(`style="${escapeAttribute(cssText)}"`);
    const open = [this.tagName, ...attributes].join(' ');
    return `<${open}>${this.childNodes.map((node) => node.outerHTML).join('')}</${this.tagName}>`;
  }

  getBoundingClientRect(): { width: number; height: number } {
    const text = this.textContent;
    if (!text) return { width: 0, height: 0 };

    const size = parseFloat(this.style.fontSize) || 16;
    const lines = text.split('\n');
    const font = {
      size,
      weight: this.style.fontWeight,
      letterSpacing: this.style.letterSpacing,
      textTransform: this.style.textTransform,
    };
    const width = lines.reduce((max, line) => Math.max(max, fakeTextWidth(line, font)), 0);
    const lineHeight = this.style.lineHeight === '' ? 1 : parseFloat(this.style.lineHeight);

    return { width, height: lines.length * lineHeight * size };
  }
}

export interface FakeDocument {
  body: FakeElement;
  head: FakeElement;
  createElement(tagName: string): FakeElement;
}

/**
 * Puts a fake `document` on the global object, and returns a function that takes it away again.
 */
export function installFakeDom(): { document: FakeDocument; uninstall: () => void } {
  const globalObject = globalThis as any;
  const previous = globalObject.document;
  const document: FakeDocument = {
    body: new FakeElement('body'),
    head: new FakeElement('head'),
    createElement: (tagName: string) => new FakeElement(tagName),
  };

  globalObject.document = document;

  return {
    document,
    uninstall: () => {
      if (previous === undefined) {
        delete globalObject.document;
      } else {
        globalObject.document = previous;
      }
    },
  };
}
