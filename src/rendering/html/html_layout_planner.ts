import ChordLyricsPair from '../../chord_sheet/chord_lyrics_pair';
import Dimensions from '../../layout/engine/dimensions';
import HtmlElementStyler from './html_element_styler';
import Line from '../../chord_sheet/line';
import { Measurer } from '../../layout/measurement/measurer';
import ParagraphGroup from './paragraph_group';
import SoftLineBreak from '../../chord_sheet/soft_line_break';
import Song from '../../chord_sheet/song';
import Tag from '../../chord_sheet/tag';
import { chordRunsFor } from './chord_run_renderer';
import { getCapos } from '../../helpers';
import { isChordTokenKind } from '../../chord_sheet/chord_line_token';
import { isComment } from '../../template_helpers';
import {
  FontConfiguration,
  FontSection,
  LayoutContentItemWithText,
  LayoutItem,
  LineStyle,
  MeasuredHtmlFormatterConfiguration,
  resolveFontConfiguration,
} from '../../formatter/configuration';
import LayoutSectionRenderer, {
  HorizontalBounds,
  LayoutRenderingBackend,
} from '../shared/layout_section_renderer';
import { LineLayout, MeasuredItem } from '../../layout/engine';
import {
  MeasuredHtmlContentArea,
  MeasuredHtmlContentFrame,
  MeasuredHtmlCss,
  MeasuredHtmlElement,
  MeasuredHtmlLayout,
  MeasuredHtmlLine,
  MeasuredHtmlParagraph,
  MeasuredHtmlSectionItem,
} from './measured_html_layout';
import Renderer, { ParagraphLayout, PositionedElement } from '../renderer';

interface ResolvedContentFrame {
  bounds: HorizontalBounds;
  frame: MeasuredHtmlContentFrame;
}

type LayoutSectionName = 'header' | 'footer';

/**
 * Places every element of a song on its page and column, and writes the result down as plain
 * {@link MeasuredHtmlLayout} data. It measures with the measurer it gets and never touches the DOM, so it runs in
 * a web worker. {@link PositionedHtmlRenderer} draws the result as HTML.
 */
class HtmlLayoutPlanner extends Renderer {
  protected configuration: MeasuredHtmlFormatterConfiguration;

  protected measurer: Measurer;

  protected styler: HtmlElementStyler;

  protected contentBounds: HorizontalBounds | undefined;

  protected contentFrame: MeasuredHtmlContentFrame | null = null;

  /** The page the drawing step would be on, which may trail {@link currentPage} */
  protected docCurrentPage = 1;

  /** The number of pages the drawing step needs */
  protected pageCount = 1;

  private plannedParagraphs: MeasuredHtmlParagraph[] = [];

  private plannedSectionItems: MeasuredHtmlSectionItem[] = [];

  private currentParagraphLines: MeasuredHtmlLine[] = [];

  private currentLayoutFontStyle: FontConfiguration | null = null;

  private currentLayoutSection: LayoutSectionName | null = null;

  private currentLayoutTextItem: LayoutContentItemWithText | null = null;

  private currentLineStyle: LineStyle | null = null;

  private _dimensions: Dimensions | null = null;

  private _dimensionCacheKey: string | null = null;

  constructor(song: Song, configuration: MeasuredHtmlFormatterConfiguration, measurer: Measurer) {
    super(song);
    this.configuration = configuration;
    this.measurer = measurer;
    this.styler = new HtmlElementStyler({
      cssClassPrefix: configuration.cssClassPrefix,
      cssClasses: configuration.cssClasses,
    });
  }

  //
  // PUBLIC API
  //

  getFontConfiguration(objectType: FontSection): FontConfiguration {
    return resolveFontConfiguration(this.configuration.fonts, objectType);
  }

  getDocumentMetadata(): Record<string, any> {
    return {
      pageWidth: this.getPageWidth(),
      pageHeight: this.getPageHeight(),
      marginLeft: this.getLeftMargin(),
      marginRight: this.getRightMargin(),
      marginTop: this.getTopMargin(),
      marginBottom: this.getBottomMargin(),
      columnWidth: this.getColumnWidth(),
      columnCount: this.getColumnCount(),
      currentPage: this.docCurrentPage,
      totalPages: this.pageCount,
      renderTime: this.renderTime,
      dimensions: this.dimensions,
    };
  }

  /**
   * Narrows the content to the used columns when `contentWidth` is `fit-columns`.
   */
  setContentFrame(maxUsedColumn: number): void {
    const resolvedFrame = this.resolveContentFrame(maxUsedColumn);
    this.contentBounds = resolvedFrame?.bounds;
    this.contentFrame = resolvedFrame?.frame || null;
  }

  /**
   * Returns what the latest {@link render} call placed, as plain data.
   */
  getMeasuredHtmlLayout(
    { totalPages, maxUsedColumn }: { totalPages: number; maxUsedColumn: number },
  ): MeasuredHtmlLayout {
    const { margins } = this.dimensions;

    return {
      pageSize: { ...this.getDocPageSize() },
      pageCount: this.pageCount,
      totalPages,
      maxUsedColumn,
      columnCount: this.getColumnCount(),
      columnWidth: this.getColumnWidth(),
      columnSpacing: this.getColumnSpacing(),
      margins: {
        top: margins.top, right: margins.right, bottom: margins.bottom, left: margins.left,
      },
      contentFrame: this.contentFrame ? { ...this.contentFrame } : null,
      contentAreas: this.planContentAreas(totalPages),
      paragraphs: this.plannedParagraphs,
      headersAndFooters: this.plannedSectionItems,
      metadata: this.song.getMetadata(this.configuration).merge(this.song.metadata).all(),
      css: this.planCss(),
    };
  }

  private planContentAreas(totalPages: number): MeasuredHtmlContentArea[] {
    return Array.from({ length: this.pageCount }, (_value, index) => ({
      page: index + 1,
      startY: this.getContentStartY(index + 1, totalPages),
      bottomY: this.getContentBottomY(index + 1, totalPages),
    }));
  }

  private planCss(): MeasuredHtmlCss {
    return {
      classPrefix: this.styler.prefix,
      classes: { ...(this.configuration.cssClasses || {}) } as Record<string, string>,
      additionalCss: this.configuration.additionalCss || null,
    };
  }

  private resolveContentFrame(maxUsedColumn: number): ResolvedContentFrame | null {
    if (this.configuration.layout.global.contentWidth !== 'fit-columns' || maxUsedColumn < 1) {
      return null;
    }

    const usedColumnCount = Math.min(maxUsedColumn, this.getColumnCount());
    const frameWidth = usedColumnCount * this.getColumnWidth() +
      (usedColumnCount - 1) * this.getColumnSpacing();
    const sourceLeft = this.getLeftMargin();
    const availableWidth = this.getPageWidth() - sourceLeft - this.getRightMargin();
    const frameLeft = sourceLeft + (availableWidth - frameWidth) / 2;
    return {
      bounds: { left: sourceLeft, right: sourceLeft + frameWidth },
      frame: { left: frameLeft, sourceLeft, width: frameWidth },
    };
  }

  //
  // ABSTRACT METHOD IMPLEMENTATIONS
  //

  protected initializeBackend(): void {
    this.plannedParagraphs = [];
    this.plannedSectionItems = [];
  }

  protected createNewPage(): void {
    this.docCurrentPage += 1;
    this.pageCount = Math.max(this.pageCount, this.docCurrentPage);
  }

  private setDocPage(page: number): void {
    this.docCurrentPage = page;
    this.pageCount = Math.max(this.pageCount, page);
  }

  protected renderChordDiagrams(): void {
    // Chord diagrams are not drawn in HTML
  }

  protected renderHeadersAndFooters(): void {
    const headerConfig = this.getHeaderConfig();
    const footerConfig = this.getFooterConfig();

    if (headerConfig) {
      this.renderLayoutForEachPage(headerConfig, 'header');
    }

    if (footerConfig) {
      this.renderLayoutForEachPage(footerConfig, 'footer');
    }

    this.resetLayoutRenderingState();
  }

  private renderLayoutForEachPage(layoutConfig: LayoutItem, section: LayoutSectionName): void {
    const totalPages = this.pageCount;

    for (let page = 1; page <= totalPages; page += 1) {
      this.docCurrentPage = page;
      this.resetLayoutRenderingState(section);
      this.createLayoutRenderer(page, totalPages).renderLayout(layoutConfig, section);
    }
  }

  private resetLayoutRenderingState(section: LayoutSectionName | null = null): void {
    this.currentLayoutSection = section;
    this.currentLayoutFontStyle = null;
    this.currentLayoutTextItem = null;
    this.currentLineStyle = null;
  }

  private createLayoutRenderer(page: number, totalPages: number): LayoutSectionRenderer {
    const backend = this.createLayoutBackend(page, totalPages);
    return new LayoutSectionRenderer(backend, {
      metadata: this.song.getMetadata(this.configuration).merge(this.song.metadata),
      margins: this.dimensions.margins,
      extraMetadata: this.getExtraMetadata(page, totalPages),
      horizontalBounds: this.contentBounds,
    });
  }

  private createLayoutBackend(page: number, totalPages: number): LayoutRenderingBackend {
    return {
      pageSize: this.getDocPageSize(),
      currentPage: page,
      totalPages,
      text: (content, x, y) => this.planSectionText(content, x, y),
      getTextWidth: (text, font) => this.measurer.measureTextWidth(text, font!),
      splitTextToSize: (text, maxWidth, font) => this.measurer.splitTextToSize(text, maxWidth, font!),
      setFontStyle: (style) => {
        this.currentLayoutFontStyle = style;
      },
      setTextItem: (item) => {
        this.currentLayoutTextItem = item;
      },
      addImage: (src, _format, x, y, width, height) => this.planSectionImage(src, x, y, width, height),
      line: (x1, y1, x2) => this.planSectionLine(x1, y1, x2),
      setLineStyle: (style) => {
        this.currentLineStyle = style;
      },
      resetDash: () => { /* no-op for HTML */ },
    };
  }

  private planSectionText(text: string, x: number, y: number): void {
    const classNames = [`${this.styler.prefix}header-text`];
    const addClass = (className: string | undefined) => {
      if (className && !classNames.includes(className)) classNames.push(className);
    };

    addClass(this.currentLayoutSection ? this.styler.getCustomClass(this.currentLayoutSection) : undefined);
    addClass(this.currentLayoutTextItem?.cssClass);

    const elementStyle = this.currentLayoutTextItem?.elementStyle;

    this.plannedSectionItems.push({
      kind: 'text',
      section: this.currentLayoutSection || 'header',
      page: this.docCurrentPage,
      x,
      y,
      text,
      classNames,
      elementStyle: elementStyle ? { ...elementStyle } as Record<string, string> : null,
      font: this.currentLayoutFontStyle ? { ...this.currentLayoutFontStyle } : null,
    });
  }

  private planSectionImage(src: string, x: number, y: number, width: number, height: number): void {
    this.plannedSectionItems.push({
      kind: 'image',
      section: this.currentLayoutSection || 'header',
      page: this.docCurrentPage,
      x,
      y,
      width,
      height,
      src,
    });
  }

  private planSectionLine(x1: number, y1: number, x2: number): void {
    const lineStyle = this.currentLineStyle;

    this.plannedSectionItems.push({
      kind: 'line',
      section: this.currentLayoutSection || 'header',
      page: this.docCurrentPage,
      x: x1,
      y: y1,
      width: x2 - x1,
      lineWidth: lineStyle?.width ?? 1,
      dashed: !!lineStyle?.dash?.length,
      color: lineStyle?.color ?? '#000000',
    });
  }

  protected renderParagraphs(paragraphLayouts: ParagraphLayout[]): void {
    paragraphLayouts.forEach((layout, index) => {
      this.renderParagraph(layout, index, paragraphLayouts);
    });
  }

  private renderParagraph(layout: ParagraphLayout, paragraphIndex: number, paragraphLayouts: ParagraphLayout[]) {
    const paragraphElements: PositionedElement[] = [];
    const originalElements = this.elements;
    this.elements = paragraphElements;
    this.currentParagraphLines = [];

    layout.units.forEach((lines) => {
      this.renderLineItems(lines);
    });

    this.plannedParagraphs.push(this.planParagraph(layout, paragraphIndex, paragraphElements));

    if (layout.addSpacing && paragraphIndex < paragraphLayouts.length - 1) {
      this.y += this.getParagraphSpacing();
    }

    this.x = this.getColumnStartX();
    this.elements = originalElements;
  }

  private planParagraph(
    layout: ParagraphLayout,
    paragraphIndex: number,
    paragraphElements: PositionedElement[],
  ): MeasuredHtmlParagraph {
    const groups = Object.values(this.groupElementsByPageAndColumn(paragraphElements));

    return {
      index: paragraphIndex,
      sectionType: layout.sectionType,
      addSpacing: layout.addSpacing,
      lines: this.currentParagraphLines,
      groups: groups.map((group, groupIndex) => this.planElementGroup(group, paragraphIndex, groupIndex, layout)),
    };
  }

  private groupElementsByPageAndColumn(elements: PositionedElement[]): Record<string, PositionedElement[]> {
    const groups: Record<string, PositionedElement[]> = {};
    elements.forEach((el) => {
      const key = `${el.page}-${el.column}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(el);
    });
    return groups;
  }

  private planElementGroup(
    group: PositionedElement[],
    paragraphIndex: number,
    groupIndex: number,
    layout: ParagraphLayout,
  ) {
    const { page, column } = group[0];
    this.setDocPage(page);

    const { prefix } = this.styler;

    return {
      page,
      column,
      bounds: ParagraphGroup.calculateBounds(group),
      className: this.styler.createClassName(
        `${prefix}paragraph`,
        `paragraph-${paragraphIndex}-${groupIndex}`,
        `${prefix}${layout.sectionType}`,
      ),
      elements: group.map((element) => this.planElement(element)),
    };
  }

  private planElement(element: PositionedElement): MeasuredHtmlElement {
    const { prefix } = this.styler;
    const chordRuns = chordRunsFor(element, this.configuration, this.useUnicodeModifiers());

    return {
      x: element.x,
      y: element.y,
      width: element.width,
      height: element.height,
      content: element.content,
      type: element.type,
      ...(element.style && { style: element.style }),
      page: element.page,
      column: element.column,
      ...(element.tokenVariant && { tokenVariant: element.tokenVariant }),
      className: this.styler.createClassName(
        `${prefix}element ${prefix}${element.type}`,
        element.tokenVariant ? `${prefix}${element.type}-${element.tokenVariant}` : undefined,
        this.styler.getCustomClass(element.type),
      ),
      ...(chordRuns && { chordRuns }),
    };
  }

  protected renderLineItems(lines: LineLayout[]): void {
    let ctx = { column: this.currentColumn, page: this.currentPage };
    lines.forEach((lineLayout) => { ctx = this.renderSingleLine(lineLayout, ctx); });
  }

  private renderSingleLine(
    lineLayout: LineLayout,
    ctx: { column: number; page: number },
  ): { column: number; page: number } {
    if (this.hasColumnBreak(lineLayout)) {
      this.moveToNextColumn();
      return this.getCurrentContext();
    }

    const currentCtx = this.handleColumnOverflow(lineLayout.lineHeight, ctx);
    this.renderLineContent(lineLayout, currentCtx);
    return currentCtx;
  }

  private getCurrentContext(): { column: number; page: number } {
    return { column: this.currentColumn, page: this.currentPage };
  }

  private handleColumnOverflow(
    lineHeight: number,
    ctx: { column: number; page: number },
  ): { column: number; page: number } {
    if (this.y + lineHeight > this.getColumnBottomY()) {
      this.moveToNextColumn();
      return this.getCurrentContext();
    }
    return ctx;
  }

  private renderLineContent(lineLayout: LineLayout, ctx: { column: number; page: number }): void {
    const {
      items, lineHeight, line, type,
    } = lineLayout;
    const yOffset = this.y;
    const { chordsYOffset, lyricsYOffset } = this.calculateChordLyricYOffsets(items, yOffset);

    this.currentParagraphLines.push({
      type, page: ctx.page, column: ctx.column, x: this.x, y: yOffset, height: lineHeight,
    });

    let currentX = this.x;
    items.forEach((measuredItem) => {
      this.renderMeasuredItem(measuredItem, currentX, yOffset, chordsYOffset, lyricsYOffset, items, line, ctx);
      currentX += measuredItem.width;
    });

    this.y += lineHeight;
    this.x = this.getColumnStartX();
  }

  private renderMeasuredItem(
    measuredItem: MeasuredItem,
    currentX: number,
    yOffset: number,
    chordsYOffset: number,
    lyricsYOffset: number,
    items: MeasuredItem[],
    line: Line | null,
    ctx: { column: number; page: number },
  ): void {
    const { item } = measuredItem;
    if (item instanceof ChordLyricsPair) {
      this.renderChordLyricsPairItem(item, currentX, chordsYOffset, lyricsYOffset, items, line as Line, ctx);
    } else if (item instanceof Tag) {
      this.renderTagItem(item, currentX, yOffset, ctx);
    } else if (item instanceof SoftLineBreak) {
      this.addTextElement(item.content, currentX, lyricsYOffset, 'lyrics');
      this.updatePosition(ctx.column, ctx.page);
    }
  }

  private renderChordLyricsPairItem(
    item: ChordLyricsPair,
    currentX: number,
    chordsYOffset: number,
    lyricsYOffset: number,
    items: MeasuredItem[],
    line: Line,
    ctx: { column: number; page: number },
  ): void {
    let { chords } = item;
    const { lyrics } = item;
    if (chords && isChordTokenKind(item.tokenKind)) {
      chords = this.processChords(item.chord ?? chords, line);
    }

    if (!this.isLyricsOnly() && chords) {
      const chordBaseline = this.getChordBaseline(item, chordsYOffset, items, chords);
      this.addChordLineToken(item, chords, currentX, chordBaseline);
      this.updatePosition(ctx.column, ctx.page);
    }

    if (lyrics && lyrics.trim() !== '') {
      this.addTextElement(lyrics, currentX, lyricsYOffset, 'lyrics');
      this.updatePosition(ctx.column, ctx.page);
    }
  }

  private renderTagItem(
    item: Tag,
    currentX: number,
    yOffset: number,
    ctx: { column: number; page: number },
  ): void {
    const isTitleSeparator = item.attributes.__titleSeparator === 'true';

    if (item.isSectionDelimiter()) {
      this.addSectionLabel(item.label, currentX, yOffset, { noUnderline: isTitleSeparator });
      this.updatePosition(ctx.column, ctx.page);
    } else if (isComment(item)) {
      this.addComment(item.value, currentX, yOffset, { noUnderline: isTitleSeparator });
      this.updatePosition(ctx.column, ctx.page);
    }
  }

  private updatePosition(column: number, page: number) {
    const lastElement = this.elements[this.elements.length - 1];
    lastElement.column = column;
    lastElement.page = page;
  }

  protected addSectionLabel(
    label: string,
    x: number,
    y: number,
    options: { noUnderline?: boolean } = {},
  ): void {
    this.addTextElementWithOptions(label, x, y, 'sectionLabel', options);
  }

  protected addComment(
    comment: string,
    x: number,
    y: number,
    options: { noUnderline?: boolean } = {},
  ): void {
    this.addTextElementWithOptions(comment, x, y, 'comment', options);
  }

  private addTextElementWithOptions(
    text: string,
    x: number,
    y: number,
    type: string,
    options: { noUnderline?: boolean } = {},
  ): void {
    const font = this.getFontForType(type);
    const { width, height } = this.measureText(text, font);
    const style = options.noUnderline ? { ...font, underline: false } : font;

    this.elements.push({
      x,
      y,
      width,
      height,
      content: text,
      type,
      style,
      page: this.currentPage,
      column: this.currentColumn,
    });
  }

  protected measureText(text: string, font: FontConfiguration): { width: number; height: number } {
    return this.measurer.measureText(text, font);
  }

  protected finalizeRendering(): void {
    this.pageCount = Math.max(this.currentPage, this.pageCount);
  }

  //
  // ABSTRACT ACCESSOR IMPLEMENTATIONS
  //

  protected getConfiguration() {
    return this.configuration;
  }

  public get dimensions(): Dimensions {
    const currentKey = this.generateDimensionCacheKey();
    if (this._dimensionCacheKey !== currentKey || this._dimensions === null) {
      this._dimensions = this.buildDimensions();
      this._dimensionCacheKey = currentKey;
    }
    return this._dimensions;
  }

  protected getDocPageSize(): { width: number; height: number } {
    return this.configuration.pageSize;
  }

  protected override getHeaderHeightForPage(page: number, totalPages: number): number {
    return this.measureLayoutSectionHeight(this.getHeaderConfig(), page, totalPages);
  }

  protected override getFooterHeightForPage(page: number, totalPages: number): number {
    return this.measureLayoutSectionHeight(this.getFooterConfig(), page, totalPages);
  }

  private measureLayoutSectionHeight(
    layoutConfig: LayoutItem | undefined,
    page: number,
    totalPages: number,
  ): number {
    if (!layoutConfig) {
      return 0;
    }

    return this.createLayoutRenderer(page, totalPages).measureLayoutHeight(layoutConfig);
  }

  private buildDimensions(): Dimensions {
    const { width, height } = this.getDocPageSize();
    const {
      columnCount,
      columnSpacing,
      minColumnWidth,
      maxColumnWidth,
    } = this.configuration.layout.sections.global;

    return new Dimensions(width, height, this.configuration.layout, {
      columnCount,
      columnSpacing,
      minColumnWidth,
      maxColumnWidth,
    });
  }

  private generateDimensionCacheKey(): string {
    const { width, height } = this.getDocPageSize();
    const { layout } = this.configuration;
    const { global } = layout.sections;

    return [
      width,
      height,
      layout.global.margins.left,
      layout.global.margins.right,
      layout.global.margins.top,
      layout.global.margins.bottom,
      layout.header?.height || 0,
      global.columnCount,
      global.columnSpacing,
      global.minColumnWidth || 0,
      global.maxColumnWidth || 0,
    ].join('-');
  }

  protected getExtraMetadata(page: number, totalPages: number): Record<string, string | string[]> {
    const baseMetadata: Record<string, string | string[]> = {
      page: page.toString(),
      pages: totalPages.toString(),
      renderTime: this.renderTime.toString(),
    };

    const capo = this.song.metadata.getSingle('capo');
    const key = this.song.metadata.getSingle('key');

    if (capo && key) {
      const capoInt = parseInt(capo, 10);
      baseMetadata.capoKey = getCapos(key)[capoInt];
    }

    return baseMetadata;
  }
}

export default HtmlLayoutPlanner;
