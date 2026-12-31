import HtmlElementStyler from './html_element_styler';
import { MeasuredHtmlFormatterConfiguration } from '../../formatter/configuration';
import { PositionedElement } from '../renderer';
import { ChordTextPart, ChordTextRun, buildChordRuns } from '../chord_shaper';

function partClassNames(part: ChordTextPart, styler: HtmlElementStyler): string[] {
  const classes = [`${styler.prefix}chord-${part}`];
  if (part === 'extensions') classes.push(`${styler.prefix}chord-extension`);
  return classes;
}

function appendRun(htmlElement: HTMLElement, run: ChordTextRun, styler: HtmlElementStyler) {
  const span = document.createElement('span');
  span.className = styler.createClassName(
    `${styler.prefix}chord-run`,
    ...partClassNames(run.part, styler),
  );
  span.textContent = run.text;
  styler.applyFontStyle(span, run.font);
  if (run.yOffset !== 0) {
    span.style.position = 'relative';
    span.style.top = `${run.yOffset}px`;
  }
  htmlElement.appendChild(span);
}

/**
 * Replaces the text of an element with one span per chord run.
 */
export function appendChordRuns(htmlElement: HTMLElement, runs: ChordTextRun[], styler: HtmlElementStyler): void {
  const target = htmlElement;
  target.textContent = '';
  runs.forEach((run) => appendRun(target, run, styler));
}

/**
 * Splits a chord element into styled runs, or returns null when the chord is drawn as plain text.
 */
export function chordRunsFor(
  element: Pick<PositionedElement, 'type' | 'content' | 'style'>,
  configuration: Pick<MeasuredHtmlFormatterConfiguration, 'chordRendering'>,
  useUnicodeModifiers: boolean,
): ChordTextRun[] | null {
  if (element.type !== 'chord' || !element.style) return null;

  return buildChordRuns(element.content, {
    chordFont: element.style,
    chordRendering: configuration.chordRendering,
    useUnicodeModifiers,
  });
}

export default function renderChordRuns(
  htmlElement: HTMLElement,
  element: PositionedElement,
  configuration: MeasuredHtmlFormatterConfiguration,
  styler: HtmlElementStyler,
  useUnicodeModifiers: boolean,
): void {
  const runs = chordRunsFor(element, configuration, useUnicodeModifiers);
  if (runs) appendChordRuns(htmlElement, runs, styler);
}
