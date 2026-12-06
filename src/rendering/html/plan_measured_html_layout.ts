import HtmlLayoutPlanner from './html_layout_planner';
import { MeasuredHtmlLayout } from './measured_html_layout';
import { Measurer } from '../../layout/measurement/measurer';
import Song from '../../chord_sheet/song';
import {
  LayoutConfig,
  LayoutEngine,
  ParagraphLayoutResult,
  layoutNeedsTotalPageAwareAutoHeight,
} from '../../layout/engine';
import { MeasuredHtmlFormatterConfiguration, resolveFontConfiguration } from '../../formatter/configuration';

interface LayoutPass {
  layouts: ParagraphLayoutResult[];
  totalPages: number;
  maxUsedColumn: number;
}

/**
 * Builds the layout engine settings. Content start and bottom come from the planner, which works them out from
 * the configuration and the measurer.
 */
// eslint-disable-next-line max-lines-per-function
export function buildLayoutConfig(
  configuration: MeasuredHtmlFormatterConfiguration,
  planner: HtmlLayoutPlanner,
  totalPages = Number.MAX_SAFE_INTEGER,
): LayoutConfig {
  const { dimensions } = planner.getDocumentMetadata();
  const { fonts, layout } = configuration;
  const { global } = layout.sections;

  return {
    width: dimensions.columnWidth,
    fonts: {
      chord: resolveFontConfiguration(fonts, 'chord'),
      rhythmSymbol: resolveFontConfiguration(fonts, 'rhythmSymbol'),
      barline: resolveFontConfiguration(fonts, 'barline'),
      instruction: resolveFontConfiguration(fonts, 'instruction'),
      noChord: resolveFontConfiguration(fonts, 'noChord'),
      annotation: resolveFontConfiguration(fonts, 'annotation'),
      lyrics: resolveFontConfiguration(fonts, 'text'),
      comment: fonts.comment,
      sectionLabel: fonts.sectionLabel,
    },
    chordSpacing: global.chordSpacing,
    chordLyricSpacing: global.chordLyricSpacing,
    linePadding: global.linePadding,
    useUnicodeModifiers: configuration.useUnicodeModifiers,
    normalizeChords: configuration.normalizeChords,
    normalizeChordSuffix: configuration.normalizeChordSuffix,
    chordRendering: configuration.chordRendering,
    unicodeFallback: configuration.unicodeFallback,

    // Column and page layout information
    totalPages,
    minY: planner.getContentStartY(1, totalPages),
    getMinYForPage: (page, pages) => planner.getContentStartY(page, pages),
    columnWidth: dimensions.columnWidth,
    columnCount: dimensions.effectiveColumnCount,
    columnSpacing: global.columnSpacing,
    minColumnWidth: global.minColumnWidth,
    maxColumnWidth: global.maxColumnWidth,
    paragraphSpacing: global.paragraphSpacing || 0,
    columnBottomY: planner.getContentBottomY(1, totalPages),
    getColumnBottomYForPage: (page, pages) => planner.getContentBottomY(page, pages),
    displayLyricsOnly: !!layout.sections?.base?.display?.lyricsOnly,
    repeatedSections: layout.sections?.base?.display?.repeatedSections,
    expandChorusDirective: configuration.expandChorusDirective,
    renderOrder: configuration.renderOrder,
    repeatPresentation: configuration.repeatPresentation,
  };
}

function runLayoutPass(
  song: Song,
  configuration: MeasuredHtmlFormatterConfiguration,
  planner: HtmlLayoutPlanner,
  measurer: Measurer,
  totalPages?: number,
): LayoutPass {
  const layoutEngine = new LayoutEngine(song, measurer, buildLayoutConfig(configuration, planner, totalPages));
  const layouts = layoutEngine.computeParagraphLayouts();

  return {
    layouts,
    totalPages: layoutEngine.getComputedPageCount(),
    maxUsedColumn: layoutEngine.getComputedMaxUsedColumn(),
  };
}

function needsPageAwareLayoutPass(configuration: MeasuredHtmlFormatterConfiguration): boolean {
  const { layout } = configuration;
  const hasAutoHeightSection = layout.header?.height === 'auto' || layout.footer?.height === 'auto';
  return layoutNeedsTotalPageAwareAutoHeight(layout) ||
    (layout.global.contentWidth === 'fit-columns' && hasAutoHeightSection);
}

/**
 * Runs the layout engine until the page count and the used column count settle (at most four passes), because
 * auto-height headers and footers and `fit-columns` depend on them.
 */
function runPageAwareLayout(
  song: Song,
  configuration: MeasuredHtmlFormatterConfiguration,
  planner: HtmlLayoutPlanner,
  measurer: Measurer,
): LayoutPass {
  let result = runLayoutPass(song, configuration, planner, measurer);
  planner.setContentFrame(result.maxUsedColumn);

  if (!needsPageAwareLayoutPass(configuration)) {
    return result;
  }

  for (let i = 0; i < 3; i += 1) {
    const nextResult = runLayoutPass(song, configuration, planner, measurer, result.totalPages);
    const stable = nextResult.totalPages === result.totalPages &&
      nextResult.maxUsedColumn === result.maxUsedColumn;
    result = nextResult;
    planner.setContentFrame(result.maxUsedColumn);
    if (stable) {
      return result;
    }
  }

  return result;
}

/**
 * Lays out a song that is ready to render (see `Formatter.prepareSong`) with a full configuration. It does not
 * touch the DOM.
 */
export function planMeasuredHtmlLayout(
  song: Song,
  configuration: MeasuredHtmlFormatterConfiguration,
  measurer: Measurer,
): MeasuredHtmlLayout {
  const planner = new HtmlLayoutPlanner(song, configuration, measurer);
  planner.initialize();

  const result = runPageAwareLayout(song, configuration, planner, measurer);
  planner.render(result.layouts, { totalPages: result.totalPages });

  return planner.getMeasuredHtmlLayout({ totalPages: result.totalPages, maxUsedColumn: result.maxUsedColumn });
}
