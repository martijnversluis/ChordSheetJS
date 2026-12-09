import Chord from '../chord';
import ChordLyricsPair from '../chord_sheet/chord_lyrics_pair';
import Comment from '../chord_sheet/comment';
import Evaluatable from '../chord_sheet/chord_pro/evaluatable';
import Formatter from './formatter';
import Item from '../chord_sheet/item';
import Key from '../key';
import Line from '../chord_sheet/line';
import Literal from '../chord_sheet/chord_pro/literal';
import Metadata from '../chord_sheet/metadata';
import SoftLineBreak from '../chord_sheet/soft_line_break';
import Song from '../chord_sheet/song';
import Tag from '../chord_sheet/tag';
import Ternary from '../chord_sheet/chord_pro/ternary';
import parseMetaValue from '../chord_sheet/chord_pro/parse_meta_value';

import { CHORD_STYLE } from '../chord_sheet/tags';
import { getBaseDefaultConfig } from './configuration/default_config_manager';
import {
  CHORDCOLOUR,
  CHORDFONT,
  CHORDSIZE,
  END_OF_ABC,
  END_OF_BRIDGE,
  END_OF_CHORUS,
  END_OF_GRID,
  END_OF_LY,
  END_OF_PART,
  END_OF_SVG,
  END_OF_TAB,
  END_OF_TEXTBLOCK,
  END_OF_VERSE,
  IMAGE,
  NEW_KEY,
  START_OF_ABC,
  START_OF_BRIDGE,
  START_OF_CHORUS,
  START_OF_GRID,
  START_OF_LY,
  START_OF_PART,
  START_OF_SVG,
  START_OF_TAB,
  START_OF_TEXTBLOCK,
  START_OF_VERSE,
  TEXTCOLOUR,
  TEXTFONT,
  TEXTSIZE,
  TITLECOLOUR,
  TITLEFONT,
  TITLESIZE,
  TRANSPOSE,
} from '../chord_sheet/tags';
import {
  ChordProFormatterConfiguration,
  chordProSpecificDefaults,
} from './configuration/chord_pro_configuration';
import {
  NUMBER, NUMERAL, NullableChordStyle, SOLFEGE, SYMBOL,
} from '../constants';
import { escapeLyrics, escapeTagValue } from './chord_pro_escaping';
import { longTagName, shortTagName } from '../chord_sheet/tag';

const NON_METADATA_HEADER_DIRECTIVES = [
  'chord',
  'column_break',
  'define',
  CHORDCOLOUR,
  CHORDFONT,
  CHORDSIZE,
  END_OF_ABC,
  END_OF_BRIDGE,
  END_OF_CHORUS,
  END_OF_GRID,
  END_OF_LY,
  END_OF_PART,
  END_OF_SVG,
  END_OF_TAB,
  END_OF_TEXTBLOCK,
  END_OF_VERSE,
  IMAGE,
  NEW_KEY,
  START_OF_ABC,
  START_OF_BRIDGE,
  START_OF_CHORUS,
  START_OF_GRID,
  START_OF_LY,
  START_OF_PART,
  START_OF_SVG,
  START_OF_TAB,
  START_OF_TEXTBLOCK,
  START_OF_VERSE,
  TEXTCOLOUR,
  TEXTFONT,
  TEXTSIZE,
  TITLECOLOUR,
  TITLEFONT,
  TITLESIZE,
  TRANSPOSE,
];

/**
 * Formats a song into a ChordPro chord sheet
 */
class ChordProFormatter extends Formatter<ChordProFormatterConfiguration> {
  protected getDefaultConfiguration(): ChordProFormatterConfiguration {
    return { ...getBaseDefaultConfig(), ...chordProSpecificDefaults } as ChordProFormatterConfiguration;
  }

  /**
   * Formats a song into a ChordPro chord sheet.
   * @param {Song} song The song to be formatted
   * @returns {string} The ChordPro string
   */
  format(song: Song): string {
    const preparedSong = this.prepareSong(song);
    const { lines } = preparedSong;
    const metadata = preparedSong.getMetadata(this.configuration);
    const { metadataLines, contentLines } = this.separateMetadataFromContent(lines);
    const formattedMetadataLines = this.formatMetadataSection(metadataLines, metadata);
    const formattedContentLines = this.formatContentSection(contentLines, metadata, preparedSong);
    return this.combineMetadataAndContent(formattedMetadataLines, formattedContentLines);
  }

  private separateMetadataFromContent(lines: Line[]): { metadataLines: Line[], contentLines: Line[] } {
    const metadataLines: Line[] = [];
    const contentLines: Line[] = [];
    let foundContentLine = false;

    lines.forEach((line) => {
      const isMetadataLine = this.isMetadataHeaderLine(line);

      // Only treat as metadata if it appears before any content line
      // This preserves contextual directives like key changes within the song
      if (isMetadataLine && !foundContentLine) {
        metadataLines.push(line);
      } else {
        contentLines.push(line);
        if (line.hasRenderableItems()) {
          foundContentLine = true;
        }
      }
    });

    return { metadataLines, contentLines };
  }

  private isMetadataHeaderLine(line: Line): boolean {
    if (line.items.length !== 1 || !(line.items[0] instanceof Tag)) {
      return false;
    }

    const tag = line.items[0] as Tag;
    const additionalMetadataDirectives = this.configuration.metadata.additionalMetadataDirectives ?? [];

    return tag.isMetaTag(additionalMetadataDirectives) || this.isNonStandardMetadataHeaderTag(tag);
  }

  private isNonStandardMetadataHeaderTag(tag: Tag): boolean {
    return tag.hasValue() &&
      !tag.hasAttributes() &&
      !tag.isRenderable() &&
      !tag.isSectionDelimiter() &&
      !tag.chordDefinition &&
      !NON_METADATA_HEADER_DIRECTIVES.includes(tag.name);
  }

  private formatMetadataSection(metadataLines: Line[], metadata: Metadata): string[] {
    const additionalMetadataDirectives = this.configuration.metadata.additionalMetadataDirectives ?? [];

    return metadataLines.map((line) => {
      const tag = line.items[0] as Tag;

      if (!tag.isStandardOrCustomMetaTag(additionalMetadataDirectives)) {
        return `{meta: ${tag.originalName} ${this.formatTagValue(tag.value, metadata, tag.expression)}}`;
      }
      return this.formatTag(tag, metadata);
    });
  }

  private formatContentSection(contentLines: Line[], metadata: Metadata, song: Song): string {
    return contentLines
      .map((line) => this.formatLine(line, metadata, song))
      .join('\n');
  }

  formatLine(line: Line, metadata: Metadata, song: Song): string {
    return line.items
      .map((item) => this.formatItem(item, metadata, line, song))
      .join('');
  }

  formatItem(item: Item, metadata: Metadata, line: Line, song: Song): string {
    type constructor = any;
    type handlerFunc = any;

    const handlers = new Map<constructor, handlerFunc>([
      [Tag, (i: Item) => this.formatTag(i as Tag, metadata)],
      [ChordLyricsPair, (i: Item) => this.formatChordLyricsPair(i as ChordLyricsPair, line, song)],
      [Comment, (i: Item) => this.formatComment(i as Comment)],
      [SoftLineBreak, (_i: Item) => '\\ '],
    ]);

    const handler = handlers.get(item.constructor);

    if (handler) {
      return handler(item);
    }

    if ('evaluate' in item) {
      return this.formatOrEvaluateItem(item, metadata);
    }

    throw new Error(`Don't know how to format a ${item}`);
  }

  private combineMetadataAndContent(formattedMetadataLines: string[], formattedContentLines: string): string {
    if (formattedMetadataLines.length > 0) {
      if (formattedContentLines.trim().length > 0) {
        return `${formattedMetadataLines.join('\n')}\n${formattedContentLines}`;
      }
      return formattedMetadataLines.join('\n');
    }

    return formattedContentLines;
  }

  formatOrEvaluateItem(item: Evaluatable, metadata: Metadata): string {
    if (this.configuration.evaluate) {
      return item.evaluate(metadata, this.configuration.metadata.separator);
    }

    if (item instanceof Ternary) {
      return this.formatTernary(item);
    }

    if (item instanceof Literal) {
      return item.evaluate();
    }

    throw new Error(`Don't know how to format a ${item.constructor.name}`);
  }

  formatTernary(ternary: Ternary): string {
    const {
      variable,
      valueTest,
      trueExpression,
      falseExpression,
    } = ternary;

    return [
      '%{',
      variable || '',
      this.formatValueTest(valueTest),
      this.formatExpressionRange(trueExpression),
      this.formatExpressionRange(falseExpression),
      '}',
    ].join('');
  }

  formatValueTest(valueTest: string | null): string {
    if (!valueTest) {
      return '';
    }

    return `=${valueTest}`;
  }

  formatExpressionRange(expressionRange: Evaluatable[]): string {
    if (!expressionRange.length) {
      return '';
    }

    return `|${expressionRange.map((expression) => this.formatExpression(expression)).join('')}`;
  }

  formatExpression(expression: Evaluatable): string {
    if (expression instanceof Ternary) {
      return this.formatTernary(expression);
    }

    if (expression instanceof Literal) {
      return expression.string;
    }

    return '';
  }

  formatTag(tag: Tag, metadata: Metadata): string {
    const directiveName = this.formatDirectiveName(tag);

    if (tag.hasAttributes()) {
      return `{${directiveName}: ${this.formatTagAttributes(tag, metadata)}}`;
    }

    if (tag.hasValue()) {
      return `{${directiveName}: ${this.formatTagValue(tag.value, metadata, tag.expression)}}`;
    }

    return `{${directiveName}}`;
  }

  private formatDirectiveName(tag: Tag): string {
    switch (this.directiveNameNormalizationFor(tag.name)) {
      case 'prefer-long':
        return longTagName(tag.name);
      case 'prefer-short':
        return shortTagName(tag.name);
      case 'none':
      default:
        return tag.originalName;
    }
  }

  private directiveNameNormalizationFor(name: string) {
    const { directiveNameNormalization } = this.configuration;

    if (typeof directiveNameNormalization === 'string') {
      return directiveNameNormalization;
    }

    return directiveNameNormalization[longTagName(name)] || directiveNameNormalization[name] ||
      directiveNameNormalization.default || 'none';
  }

  formatTagValue(value: string, metadata: Metadata, expression = parseMetaValue(value)): string {
    if (this.configuration.evaluate) {
      return escapeTagValue(this.evaluateTagValue(value, metadata));
    }

    if (!expression) {
      return escapeTagValue(value);
    }

    return expression.expressions
      .map((part) => (part instanceof Literal ? escapeTagValue(part.string) : this.formatExpression(part)))
      .join('');
  }

  private evaluateTagValue(value: string, metadata: Metadata): string {
    if (!this.configuration.evaluate) {
      return value;
    }

    const expression = parseMetaValue(value);
    return expression ? expression.evaluate(metadata, this.configuration.metadata.separator) : value;
  }

  formatTagAttributes(tag: Tag, metadata: Metadata) {
    const keys = Object.keys(tag.attributes);

    if (keys.length === 0) {
      return '';
    }

    return keys.map((key) => `${key}="${this.evaluateTagValue(tag.attributes[key], metadata)}"`).join(' ');
  }

  formatChordLyricsPair(chordLyricsPair: ChordLyricsPair, line: Line, song: Song): string {
    return [
      this.formatChordLyricsPairChords(chordLyricsPair, line, song),
      this.formatChordLyricsPairLyrics(chordLyricsPair),
    ].join('');
  }

  formatChordLyricsPairChords(chordLyricsPair: ChordLyricsPair, line: Line, song: Song): string {
    if (chordLyricsPair.chords) {
      const chordObj = chordLyricsPair.chord;
      if (!chordObj) {
        return `[${chordLyricsPair.chords}]`;
      }

      const contextKey = this.configuration.applyChordStyle ? Key.wrap(line.key || song.key) : null;

      const normalizedChord = this.configuration.normalizeChords ?
        chordObj.normalize(contextKey, { normalizeSuffix: this.configuration.normalizeChordSuffix }) :
        chordObj;

      const finalChord = this.configuration.applyChordStyle ?
        this.changeChordType(normalizedChord, contextKey, song) :
        normalizedChord;

      return `[${finalChord}]`;
    }

    if (chordLyricsPair.annotation) {
      return `[*${chordLyricsPair.annotation}]`;
    }

    return '';
  }

  private changeChordType(chord: Chord, contextKey: Key | null, song: Song): Chord {
    const style = song.metadata.getSingle(CHORD_STYLE) as NullableChordStyle;

    switch (style) {
      case SYMBOL:
        return chord.toChordSymbol(contextKey);
      case SOLFEGE:
        return chord.toChordSolfege(contextKey);
      case NUMERAL:
        return chord.toNumeral(contextKey);
      case NUMBER:
        return chord.toNumeric(contextKey);
      default:
        return chord;
    }
  }

  formatChordLyricsPairLyrics(chordLyricsPair: ChordLyricsPair): string {
    return escapeLyrics(chordLyricsPair.lyrics || '');
  }

  formatComment(comment: Comment): string {
    return `#${comment.content}`;
  }
}

export default ChordProFormatter;
