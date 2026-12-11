import { ChordTextRun } from '../chord_shaper';
import { FontConfiguration } from '../../formatter/configuration';

/**
 * Plain data that describes a measured HTML chart: where every piece of text goes on which page. It holds no
 * class instances, no functions and no links back into the song, so it survives `structuredClone` and
 * `postMessage`. Make it with {@link computeMeasuredHtmlLayout} and draw it with {@link drawMeasuredHtmlLayout}.
 */
export interface MeasuredHtmlLayout {
  /** The page size in px */
  pageSize: { width: number; height: number };

  /** The number of pages to draw */
  pageCount: number;

  /** The page count the layout engine computed */
  totalPages: number;

  /** The highest column number that holds content */
  maxUsedColumn: number;

  columnCount: number;

  columnWidth: number;

  columnSpacing: number;

  margins: { top: number; right: number; bottom: number; left: number };

  /** The frame that centers the used columns, when `contentWidth` is `fit-columns` */
  contentFrame: MeasuredHtmlContentFrame | null;

  /** Where content starts and ends on each page, first page first */
  contentAreas: MeasuredHtmlContentArea[];

  paragraphs: MeasuredHtmlParagraph[];

  /** Header and footer items, in drawing order */
  headersAndFooters: MeasuredHtmlSectionItem[];

  /** The song metadata the headers and footers were made from */
  metadata: Record<string, string | string[]>;

  /** The CSS settings the HTML is drawn with */
  css: MeasuredHtmlCss;
}

export interface MeasuredHtmlContentFrame {
  left: number;
  sourceLeft: number;
  width: number;
}

export interface MeasuredHtmlContentArea {
  page: number;
  startY: number;
  bottomY: number;
}

export interface MeasuredHtmlCss {
  classPrefix: string;
  classes: Record<string, string>;
  additionalCss: string | null;
}

export interface MeasuredHtmlBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/**
 * A piece of text to draw, such as a chord, lyrics, a section label or a comment.
 */
export interface MeasuredHtmlElement {
  /** Left edge in page px */
  x: number;

  /** Top edge in page px */
  y: number;

  /** Measured width */
  width: number;

  /** Measured height */
  height: number;

  /** The text to draw */
  content: string;

  /** `chord`, `lyrics`, `sectionLabel`, `comment`, `rhythm-symbol`, `barline` and so on */
  type: string;

  /** The font to draw with */
  style?: FontConfiguration;

  page: number;

  column: number;

  tokenVariant?: string;

  /** The CSS classes of the element */
  className: string;

  /** The styled parts of a chord, when the chord is drawn in parts */
  chordRuns?: ChordTextRun[];
}

/**
 * The part of a paragraph that sits in one column of one page.
 */
export interface MeasuredHtmlParagraphGroup {
  page: number;
  column: number;
  bounds: MeasuredHtmlBounds;
  className: string;
  elements: MeasuredHtmlElement[];
}

/**
 * A line of a paragraph, with its place on the page.
 */
export interface MeasuredHtmlLine {
  type: 'ChordLyricsPair' | 'Comment' | 'SectionLabel' | 'Tag' | 'Empty';
  page: number;
  column: number;
  x: number;
  y: number;
  height: number;
}

export interface MeasuredHtmlParagraph {
  index: number;
  sectionType: string;
  addSpacing: boolean;
  lines: MeasuredHtmlLine[];
  groups: MeasuredHtmlParagraphGroup[];
}

export interface MeasuredHtmlSectionText {
  kind: 'text';
  section: 'header' | 'footer';
  page: number;
  x: number;
  y: number;
  text: string;
  classNames: string[];
  elementStyle: Record<string, string> | null;
  font: FontConfiguration | null;
}

export interface MeasuredHtmlSectionImage {
  kind: 'image';
  section: 'header' | 'footer';
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  src: string;
}

export interface MeasuredHtmlSectionLine {
  kind: 'line';
  section: 'header' | 'footer';
  page: number;
  x: number;
  y: number;
  width: number;
  lineWidth: number;
  dashed: boolean;
  color: string;
}

export type MeasuredHtmlSectionItem = MeasuredHtmlSectionText | MeasuredHtmlSectionImage | MeasuredHtmlSectionLine;
