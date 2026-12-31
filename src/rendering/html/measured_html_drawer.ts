import HtmlDocWrapper from './html_doc_wrapper';
import HtmlElementStyler from './html_element_styler';
import ParagraphGroup from './paragraph_group';
import { appendChordRuns } from './chord_run_renderer';
import {
  MeasuredHtmlElement,
  MeasuredHtmlLayout,
  MeasuredHtmlParagraphGroup,
  MeasuredHtmlSectionImage,
  MeasuredHtmlSectionItem,
  MeasuredHtmlSectionLine,
  MeasuredHtmlSectionText,
} from './measured_html_layout';

declare const document: any;
declare type HTMLElement = any;

function stylerFor(layout: MeasuredHtmlLayout): HtmlElementStyler {
  return new HtmlElementStyler({
    cssClassPrefix: layout.css.classPrefix,
    cssClasses: layout.css.classes,
  });
}

function createElementDiv(element: MeasuredHtmlElement, left: number, top: number): HTMLElement {
  const div = document.createElement('div');
  div.className = element.className;

  Object.assign(div.style, {
    position: 'absolute',
    left: `${left}px`,
    top: `${top}px`,
  });

  div.textContent = element.content;
  return div;
}

function drawParagraphGroup(group: MeasuredHtmlParagraphGroup, doc: HtmlDocWrapper, styler: HtmlElementStyler) {
  const { bounds } = group;
  doc.setPage(group.page);

  const paragraphDiv = ParagraphGroup.createElement(bounds, group.className);

  group.elements.forEach((element) => {
    const htmlElement = createElementDiv(element, element.x - bounds.minX, element.y - bounds.minY);
    if (element.chordRuns) appendChordRuns(htmlElement, element.chordRuns, styler);
    styler.applyElementStyle(htmlElement, element);
    paragraphDiv.appendChild(htmlElement);
  });

  doc.addElement(paragraphDiv, bounds.minX, bounds.minY);
}

function drawSectionText(item: MeasuredHtmlSectionText, styler: HtmlElementStyler): HTMLElement {
  const element = document.createElement('div');
  element.className = item.classNames.join(' ');
  element.textContent = item.text;

  if (item.elementStyle) {
    Object.assign(element.style, item.elementStyle);
  }

  if (item.font) {
    styler.applyFontStyle(element, item.font);
  }

  return element;
}

function drawSectionImage(item: MeasuredHtmlSectionImage, styler: HtmlElementStyler): HTMLElement {
  const img = document.createElement('img');
  img.className = `${styler.prefix}image`;
  img.src = item.src;
  img.style.width = `${item.width}px`;
  img.style.height = `${item.height}px`;
  return img;
}

function drawSectionLine(item: MeasuredHtmlSectionLine, styler: HtmlElementStyler): HTMLElement {
  const lineElement = document.createElement('div');
  lineElement.className = `${styler.prefix}line`;
  lineElement.style.width = `${item.width}px`;
  lineElement.style.height = '0';
  lineElement.style.borderBottomWidth = `${item.lineWidth}px`;
  lineElement.style.borderBottomStyle = item.dashed ? 'dashed' : 'solid';
  lineElement.style.borderBottomColor = item.color;
  return lineElement;
}

function drawSectionItem(item: MeasuredHtmlSectionItem, doc: HtmlDocWrapper, styler: HtmlElementStyler): void {
  let element: HTMLElement;

  switch (item.kind) {
    case 'text':
      element = drawSectionText(item, styler);
      break;
    case 'image':
      element = drawSectionImage(item, styler);
      break;
    default:
      element = drawSectionLine(item, styler);
      break;
  }

  doc.setPage(item.page);
  doc.addElement(element, item.x, item.y);
}

/**
 * Draws a layout into a document wrapper. It does not measure anything.
 * @param layout The layout to draw
 * @param doc The wrapper of the element to draw into
 */
export function drawMeasuredHtmlLayoutIntoDoc(layout: MeasuredHtmlLayout, doc: HtmlDocWrapper): void {
  const styler = stylerFor(layout);

  doc.setContentFrame(layout.contentFrame);
  while (doc.totalPages < layout.pageCount) {
    doc.createPage();
  }

  layout.paragraphs.forEach((paragraph) => {
    paragraph.groups.forEach((group) => drawParagraphGroup(group, doc, styler));
  });

  layout.headersAndFooters.forEach((item) => drawSectionItem(item, doc, styler));
}

/**
 * Adds the `additionalCss` of a layout to the document head, when there is any.
 */
export function injectMeasuredHtmlCss(layout: Pick<MeasuredHtmlLayout, 'css'>): void {
  const { additionalCss } = layout.css;
  if (!additionalCss || typeof document === 'undefined' || !document.head) return;

  const styleElement = document.createElement('style');
  styleElement.textContent = additionalCss;
  document.head.appendChild(styleElement);
}

/**
 * Draws a layout from {@link computeMeasuredHtmlLayout} as HTML. It empties the container first, and it does
 * not measure anything, so it is quick. Run it on the main thread.
 * @param layout The layout to draw
 * @param container The element to draw into
 * @returns The container
 */
export function drawMeasuredHtmlLayout(layout: MeasuredHtmlLayout, container: HTMLElement): HTMLElement {
  while (container.firstChild) {
    container.removeChild(container.firstChild);
  }

  injectMeasuredHtmlCss(layout);

  const doc = new HtmlDocWrapper(container, layout.pageSize);
  drawMeasuredHtmlLayoutIntoDoc(layout, doc);
  doc.dispose();

  return container;
}
