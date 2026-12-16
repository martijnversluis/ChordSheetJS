import { MeasuredHtmlFormatterConfiguration } from './configuration';
import { MeasuredHtmlLayout } from '../rendering/html/measured_html_layout';
import MeasurementBasedFormatter from './measurement_based_formatter';
import Song from '../chord_sheet/song';
import { drawMeasuredHtmlLayout } from '../rendering/html/measured_html_drawer';
import { getMeasuredHtmlDefaultConfig } from './configuration/default_config_manager';
import { planMeasuredHtmlLayout } from '../rendering/html/plan_measured_html_layout';
import { DomMeasurer, Measurer } from '../layout/measurement';

declare type HTMLElement = any;

export interface MeasuredHtmlFormatterOptions {
  /**
   * The measurer to lay out with. The formatter never disposes a measurer it was given. Without one, the
   * formatter makes a {@link DomMeasurer} when it first lays out, and disposes it in {@link dispose}.
   */
  measurer?: Measurer;
}

/**
 * MeasuredHtmlFormatter formats a song into HTML with absolute positioning.
 *
 * {@link format} runs in two steps that you can also call on their own: {@link computeLayout} measures and places
 * everything and returns plain data, and {@link draw} turns that data into HTML. The first step needs no DOM
 * when the measurer needs none (such as a {@link CanvasMeasurer} on an `OffscreenCanvas`), so it can run in a web
 * worker. See also {@link computeMeasuredHtmlLayout} and {@link drawMeasuredHtmlLayout}.
 */
class MeasuredHtmlFormatter extends MeasurementBasedFormatter<MeasuredHtmlFormatterConfiguration> {
  private layout: MeasuredHtmlLayout | null = null;

  private readonly container: HTMLElement | null;

  private readonly givenMeasurer: Measurer | null;

  private ownMeasurer: DomMeasurer | null = null;

  /**
   * Creates a new HTML formatter
   * @param container The HTML container element to render into. Only {@link format} and {@link draw} need it.
   * @param options Formatter options, such as the measurer
   */
  constructor(container?: HTMLElement | null, options: MeasuredHtmlFormatterOptions = {}) {
    super();
    this.container = container ?? null;
    this.givenMeasurer = options.measurer ?? null;
  }

  /**
   * Get the default configuration for HTML formatter
   */
  protected getDefaultConfiguration(): MeasuredHtmlFormatterConfiguration {
    return getMeasuredHtmlDefaultConfig();
  }

  /**
   * Formats a song into HTML with absolute positioning.
   * @param song - The song to format.
   */
  format(song: Song): void {
    this.draw(this.computeLayout(song));
  }

  /**
   * Measures and places every element of the song, and returns the result as plain data. It does not touch the
   * DOM unless the measurer does. It also updates {@link diagnostics} and {@link songMapEntries}.
   * @param song - The song to lay out.
   */
  computeLayout(song: Song): MeasuredHtmlLayout {
    const preparedSong = this.prepareSong(song);
    this.collectSongMap(preparedSong);
    return planMeasuredHtmlLayout(preparedSong, this.configuration, this.getMeasurer());
  }

  /**
   * Draws a layout into the container, replacing what was there. It does not measure.
   * @param layout - A layout from {@link computeLayout} or {@link computeMeasuredHtmlLayout}.
   */
  draw(layout: MeasuredHtmlLayout): void {
    if (!this.container) {
      throw new Error('MeasuredHtmlFormatter needs a container to draw into');
    }

    drawMeasuredHtmlLayout(layout, this.container);
    this.layout = layout;
  }

  /**
   * The layout drawn last, or null before the first draw.
   */
  getLayout(): MeasuredHtmlLayout | null {
    return this.layout;
  }

  /**
   * Gets the HTML output
   */
  getHTML(): HTMLElement {
    if (!this.layout) {
      throw new Error('Renderer not initialized');
    }
    return this.container;
  }

  /**
   * Generates HTML as a string
   */
  getHTMLString(): string {
    return this.getHTML().outerHTML;
  }

  /**
   * Clean up resources when the formatter is no longer needed. Disposes the measurer the formatter made. The
   * formatter makes a new one if you format again.
   */
  dispose(): void {
    if (this.ownMeasurer) {
      this.ownMeasurer.dispose();
      this.ownMeasurer = null;
    }
    this.layout = null;
  }

  private getMeasurer(): Measurer {
    if (this.givenMeasurer) return this.givenMeasurer;
    if (!this.ownMeasurer) this.ownMeasurer = new DomMeasurer();
    return this.ownMeasurer;
  }
}

export default MeasuredHtmlFormatter;
