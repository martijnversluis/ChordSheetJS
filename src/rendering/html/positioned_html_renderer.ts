import HtmlDocWrapper from './html_doc_wrapper';
import HtmlLayoutPlanner from './html_layout_planner';
import { MeasuredHtmlFormatterConfiguration } from '../../formatter/configuration';
import { Measurer } from '../../layout/measurement/measurer';
import { ParagraphLayout } from '../renderer';
import Song from '../../chord_sheet/song';
import { drawMeasuredHtmlLayoutIntoDoc, injectMeasuredHtmlCss } from './measured_html_drawer';

declare type HTMLElement = any;

/**
 * Measures through the document wrapper, so the renderer and the wrapper share one measurer.
 */
function docMeasurer(doc: HtmlDocWrapper): Measurer {
  return {
    measureText: (text, font) => {
      const { w, h } = doc.getTextDimensions(text, font);
      return { width: w, height: h };
    },
    measureTextWidth: (text, font) => doc.getTextWidth(text, font),
    measureTextHeight: (text, font) => doc.getTextDimensions(text, font).h,
    splitTextToSize: (text, maxWidth, font) => doc.splitTextToSize(text, maxWidth, font),
  };
}

/**
 * HtmlRenderer renders a song as HTML with absolute positioning. It places the elements with
 * {@link HtmlLayoutPlanner} and then draws that plan into the container.
 */
class PositionedHtmlRenderer extends HtmlLayoutPlanner {
  container: HTMLElement;

  doc: HtmlDocWrapper;

  /**
   * Creates a new HtmlRenderer
   * @param song The song to render
   * @param container The element to draw into
   * @param configuration The formatter configuration
   * @param measurer The measurer to use. Without one the renderer makes a {@link DomMeasurer} when it first
   * measures, and disposes it in {@link dispose}. It never disposes a measurer it was given.
   */
  constructor(
    song: Song,
    container: HTMLElement,
    configuration: MeasuredHtmlFormatterConfiguration,
    measurer?: Measurer,
  ) {
    if (!container) {
      throw new Error('Container element is required');
    }

    const doc = new HtmlDocWrapper(container, {
      width: configuration.pageSize.width,
      height: configuration.pageSize.height,
    }, measurer);

    super(song, configuration, docMeasurer(doc));
    this.container = container;
    this.doc = doc;
  }

  getDocumentMetadata(): Record<string, any> {
    return {
      ...super.getDocumentMetadata(),
      currentPage: this.doc.currentPage,
      totalPages: this.doc.totalPages,
    };
  }

  getDoc(): HtmlDocWrapper {
    return this.doc;
  }

  getHTML(): HTMLElement {
    return this.container;
  }

  setContentFrame(maxUsedColumn: number): void {
    super.setContentFrame(maxUsedColumn);
    this.doc.setContentFrame(this.contentFrame);
  }

  render(paragraphLayouts: ParagraphLayout[], config?: { totalPages?: number }): void {
    super.render(paragraphLayouts, config);

    const layout = this.getMeasuredHtmlLayout({
      totalPages: config?.totalPages ?? this.pageCount,
      maxUsedColumn: 0,
    });

    drawMeasuredHtmlLayoutIntoDoc(layout, this.doc);
  }

  protected getDocPageSize(): { width: number; height: number } {
    return this.doc ? this.doc.pageSize : super.getDocPageSize();
  }

  dispose(): void {
    if (this.doc) {
      this.doc.dispose();
    }
  }

  protected initializeBackend(): void {
    super.initializeBackend();
    injectMeasuredHtmlCss({
      css: {
        classPrefix: this.styler.prefix,
        classes: {},
        additionalCss: this.configuration.additionalCss || null,
      },
    });
  }
}

export default PositionedHtmlRenderer;
