import AstType from './chord_sheet/ast_type';
import Chord from './chord';
import ChordDefinition from './chord_definition/chord_definition';
import ChordLyricsPair from './chord_sheet/chord_lyrics_pair';
import Comment from './chord_sheet/comment';
import Composite from './chord_sheet/chord_pro/composite';
import Evaluatable from './chord_sheet/chord_pro/evaluatable';
import Item from './chord_sheet/item';
import Line from './chord_sheet/line';
import Literal from './chord_sheet/chord_pro/literal';
import SoftLineBreak from './chord_sheet/soft_line_break';
import Song from './chord_sheet/song';
import SongBuilder from './song_builder';
import Tag from './chord_sheet/tag';
import Ternary from './chord_sheet/chord_pro/ternary';

import { Notation } from './constants';
import { warn } from './utilities';
import {
  classifyChordLineToken,
  isChordTokenKind,
  resolveChordLineTokenClassification,
} from './chord_sheet/chord_line_token';

import {
  SerializedChordDefinition,
  SerializedChordLyricsPair,
  SerializedComment,
  SerializedComponent,
  SerializedItem,
  SerializedLine, SerializedLiteral,
  SerializedSong,
  SerializedTag, SerializedTernary,
} from './serialized_types';

function serializedTokenClassification(
  tokenKind: SerializedChordLyricsPair['tokenKind'],
  tokenVariant: SerializedChordLyricsPair['tokenVariant'],
) {
  if (tokenKind === undefined) return undefined;
  return { kind: tokenKind, ...(tokenVariant !== undefined && { variant: tokenVariant }) };
}

const CHORD_LYRICS_PAIR = 'chordLyricsPair';
const CHORD_SHEET = 'chordSheet';
const COMMENT = 'comment';
const LINE = 'line';
const SOFT_LINE_BREAK = 'softLineBreak';
const TAG = 'tag';
const TERNARY = 'ternary';

/**
 * Serializes a song into een plain object, and deserializes the serialized object back into a {@link Song}
 */
class ChordSheetSerializer {
  song: Song = new Song();

  songBuilder: SongBuilder = new SongBuilder(this.song);

  notation: Notation | null = null;

  /**
   * Serializes the chord sheet to a plain object, which can be converted to any format like JSON, XML etc
   * Can be deserialized using {@link deserialize}
   * @returns object A plain JS object containing all chord sheet data
   */
  serialize(song: Song): SerializedSong {
    return {
      type: CHORD_SHEET,
      lines: song.lines.map((line) => this.serializeLine(line)),
    };
  }

  serializeLine(line: Line): SerializedLine {
    return {
      type: LINE,
      items: line.items.map((item) => this.serializeItem(item) as SerializedItem),
    };
  }

  serializeItem(item: AstType): SerializedComponent {
    type constructor = any;
    type handler = any;

    const serializers = new Map<constructor, handler>([
      [Tag, this.serializeTag.bind(this)],
      [ChordLyricsPair, this.serializeChordLyricsPair.bind(this)],
      [Ternary, this.serializeTernary.bind(this)],
      [Literal, this.serializeLiteral.bind(this)],
      [Comment, this.serializeComment.bind(this)],
      [SoftLineBreak, () => ({ type: SOFT_LINE_BREAK })],
    ]);

    const serializer = serializers.get(item.constructor);

    if (!serializer) {
      throw new Error(`Don't know how to serialize ${item.constructor.name}`);
    }

    return serializer(item);
  }

  serializeChordDefinition(chordDefinition: ChordDefinition): SerializedChordDefinition {
    return {
      name: chordDefinition.name,
      baseFret: chordDefinition.baseFret,
      frets: chordDefinition.frets,
      fingers: chordDefinition.fingers,
    };
  }

  serializeTag(tag: Tag): SerializedTag {
    const serializedTag: SerializedTag = {
      type: TAG,
      name: tag.originalName,
      value: tag.value,
      attributes: tag.attributes || {},
    };

    if (tag.chordDefinition) {
      serializedTag.chordDefinition = this.serializeChordDefinition(tag.chordDefinition);
    }

    if (tag.selector) {
      serializedTag.selector = tag.selector;
      serializedTag.isNegated = tag.isNegated;
    }

    return serializedTag;
  }

  serializeChordLyricsPair(chordLyricsPair: ChordLyricsPair): SerializedChordLyricsPair {
    const serialized: SerializedChordLyricsPair = {
      type: CHORD_LYRICS_PAIR,
      chords: chordLyricsPair.chords,
      chord: null,
      lyrics: chordLyricsPair.lyrics,
      annotation: chordLyricsPair.annotation,
    };

    if (chordLyricsPair.isRhythmSymbol) {
      serialized.isRhythmSymbol = true;
    }

    const inferred = classifyChordLineToken(chordLyricsPair.chords, chordLyricsPair.annotation || '');
    if (chordLyricsPair.tokenKind !== inferred.kind || chordLyricsPair.tokenVariant !== inferred.variant) {
      serialized.tokenKind = chordLyricsPair.tokenKind;
      serialized.tokenVariant = chordLyricsPair.tokenVariant;
    }

    return serialized;
  }

  serializeTernary(ternary: Ternary): object {
    return {
      type: TERNARY,
      variable: ternary.variable,
      valueTest: ternary.valueTest,
      trueExpression: this.serializeExpression(ternary.trueExpression),
      falseExpression: this.serializeExpression(ternary.falseExpression),
    };
  }

  serializeLiteral(literal: Literal) {
    return literal.string;
  }

  serializeExpression(expression: AstType[]) {
    return expression.map((part) => this.serializeItem(part));
  }

  serializeComment(comment: Comment): SerializedComment {
    return { type: COMMENT, comment: comment.content };
  }

  /**
   * Deserializes a song that has been serialized using {@link serialize}
   * @param {object} serializedSong The serialized song
   * @param {object} [options] Deserialization options
   * @param {Notation|null} [options.notation] When `'german'`, chord strings on the song are eagerly
   * parsed with German notation (`B` = B-flat, `H` = B natural) so the preference survives transpose
   * and re-serialization. Defaults to English semantics.
   * @returns {Song} The deserialized song
   */
  deserialize(serializedSong: SerializedSong, options: { notation?: Notation | null } = {}): Song {
    this.notation = options.notation ?? null;
    this.parseAstComponent(serializedSong);
    return this.song;
  }

  parseAstComponent(astComponent: SerializedComponent)
    : null | ChordLyricsPair | Tag | Comment | Ternary | Literal | SoftLineBreak {
    if (typeof astComponent === 'string') return new Literal(astComponent);

    switch (astComponent.type) {
      case CHORD_SHEET:
        this.parseChordSheet(astComponent);
        break;
      case CHORD_LYRICS_PAIR:
        return this.parseChordLyricsPair(astComponent);
      case COMMENT:
        return this.parseComment(astComponent);
      case SOFT_LINE_BREAK:
        return new SoftLineBreak();
      case TAG:
        return this.parseTag(astComponent);
      case TERNARY:
        return this.parseTernary(astComponent);
      case LINE:
        this.parseLine(astComponent);
        break;
      default:
        warn(`Unhandled AST component "${astComponent.type}"`);
    }

    return null;
  }

  parseChordSheet(astComponent: SerializedSong): void {
    const { lines } = astComponent;
    this.song = new Song();
    this.songBuilder = new SongBuilder(this.song);
    lines.forEach((line) => this.parseAstComponent(line));
  }

  parseLine(astComponent: SerializedLine): void {
    const { items } = astComponent;
    this.songBuilder.addLine();

    items.forEach((item) => {
      const parsedItem = this.parseAstComponent(item) as Item;
      this.songBuilder.addItem(parsedItem);
    });
  }

  parseChordLyricsPair(astComponent: SerializedChordLyricsPair): ChordLyricsPair {
    const {
      chord, chords, lyrics, annotation, isRhythmSymbol, tokenKind, tokenVariant,
    } = astComponent;

    const chordString = chord ? new Chord(chord).toString() : chords;
    const classification = resolveChordLineTokenClassification(
      chordString,
      annotation || '',
      isRhythmSymbol,
      serializedTokenClassification(tokenKind, tokenVariant),
    );
    const eagerChord = this.notation && chordString && isChordTokenKind(classification.kind) ?
      Chord.parse(chordString, { notation: this.notation }) :
      null;

    return new ChordLyricsPair(
      eagerChord ? eagerChord.toString() : chordString,
      lyrics,
      annotation,
      eagerChord,
      classification.kind === 'rhythm-symbol',
      classification,
    );
  }

  parseTag(astComponent: SerializedTag): Tag {
    const {
      name,
      value,
      location: { offset = null, line = null, column = null } = {},
      chordDefinition,
      attributes,
      selector,
      isNegated,
    } = astComponent;
    const tag = new Tag(name, value, { line, column, offset }, attributes);
    tag.selector = selector || null;
    tag.isNegated = isNegated || false;

    const expression = this.buildTagExpression(astComponent);
    if (expression) tag.expression = expression;

    if (chordDefinition) {
      tag.chordDefinition = new ChordDefinition(
        chordDefinition.name,
        chordDefinition.baseFret,
        chordDefinition.frets,
        chordDefinition.fingers,
      );
    }

    return tag;
  }

  // `{meta: name value}` tags re-split their value into a name/value pair, so the expression that was
  // parsed for the combined string no longer matches; returning undefined lets the tag derive it lazily.
  private buildTagExpression(astComponent: SerializedTag): Composite | undefined {
    if (!astComponent.expression || astComponent.name === 'meta') {
      return undefined;
    }

    return new Composite(this.parseExpression(astComponent.expression) as Evaluatable[]);
  }

  parseComment(astComponent: SerializedComment): Comment {
    const { comment } = astComponent;
    return new Comment(comment);
  }

  parseTernary(astComponent: SerializedTernary): Ternary {
    const {
      variable,
      valueTest,
      trueExpression,
      falseExpression,
      location: { offset = null, line = null, column = null } = {},
    } = astComponent;

    return new Ternary({
      variable,
      valueTest,
      trueExpression: this.parseExpression(trueExpression) as Evaluatable[],
      falseExpression: this.parseExpression(falseExpression) as Evaluatable[],
      offset,
      line,
      column,
    });
  }

  parseExpression(expression: (SerializedLiteral | SerializedTernary)[]): (AstType | null)[] {
    return (expression || [])
      .map((part) => this.parseAstComponent(part))
      .filter((part) => part !== null);
  }
}

export default ChordSheetSerializer;
