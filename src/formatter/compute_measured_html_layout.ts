import { DeepPartial } from '../utilities';
import MeasuredHtmlFormatter from './measured_html_formatter';
import { MeasuredHtmlFormatterConfiguration } from './configuration';
import { MeasuredHtmlLayout } from '../rendering/html/measured_html_layout';
import { Measurer } from '../layout/measurement/measurer';
import Song from '../chord_sheet/song';

export interface ComputeMeasuredHtmlLayoutOptions {
  /** The measurer to lay out with. The caller owns it: this function does not dispose it. */
  measurer: Measurer;

  /** The {@link MeasuredHtmlFormatter} configuration. Missing values take the defaults. */
  configuration?: DeepPartial<MeasuredHtmlFormatterConfiguration>;
}

/**
 * Lays out a song for {@link MeasuredHtmlFormatter} and returns plain data that you can send to another thread
 * with `postMessage`. It does not touch the DOM, so with a DOM-free measurer, such as {@link CanvasMeasurer} on an
 * `OffscreenCanvas`, it runs in a web worker. Draw the result with {@link drawMeasuredHtmlLayout}.
 *
 * @param song The song to lay out
 * @param options The measurer and the configuration
 * @returns The layout
 */
export function computeMeasuredHtmlLayout(song: Song, options: ComputeMeasuredHtmlLayoutOptions): MeasuredHtmlLayout {
  const formatter = new MeasuredHtmlFormatter(null, { measurer: options.measurer });

  if (options.configuration) {
    formatter.configure(options.configuration);
  }

  return formatter.computeLayout(song);
}

export default computeMeasuredHtmlLayout;
