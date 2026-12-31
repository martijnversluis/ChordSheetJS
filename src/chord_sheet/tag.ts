import AstComponent from './ast_component';
import ChordDefinition from '../chord_definition/chord_definition';
import Composite from './chord_pro/composite';
import TagInterpreter from './tag_interpreter';
import TraceInfo from './trace_info';
import parseMetaValue from './chord_pro/parse_meta_value';

import {
  ALBUM,
  ARRANGER,
  ARTIST,
  CAPO,
  CHORDCOLOUR,
  CHORDFONT,
  CHORDSIZE,
  CHORD_STYLE,
  CHORUS,
  COMMENT,
  COMPOSER,
  COPYRIGHT,
  DURATION,
  END_OF_BRIDGE,
  END_OF_CHORUS,
  END_OF_GRID,
  END_OF_PART,
  END_OF_TAB,
  END_OF_VERSE,
  IMAGE,
  KEY,
  LYRICIST,
  NEW_KEY, SORTTITLE,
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
  SUBTITLE,
  TEMPO,
  TEXTCOLOUR,
  TEXTFONT,
  TEXTSIZE,
  TIME,
  TITLE,
  YEAR,
  _KEY,
} from './tags';

import { END_TAG, START_TAG } from '../constants';
import { TAG_BRAND, brandPrototype, hasBrand } from './object_brand';

const CHORDFONT_SHORT = 'cf';
const CHORDSIZE_SHORT = 'cs';
const COMMENT_SHORT = 'c';
const END_OF_BRIDGE_SHORT = 'eob';
const END_OF_CHORUS_SHORT = 'eoc';
const END_OF_GRID_SHORT = 'eog';
const END_OF_TAB_SHORT = 'eot';
const END_OF_VERSE_SHORT = 'eov';
const END_OF_PART_SHORT = 'eop';
const NEW_KEY_SHORT = 'nk';
const START_OF_BRIDGE_SHORT = 'sob';
const START_OF_CHORUS_SHORT = 'soc';
const START_OF_GRID_SHORT = 'sog';
const START_OF_TAB_SHORT = 'sot';
const START_OF_VERSE_SHORT = 'sov';
const START_OF_PART_SHORT = 'sop';
const SUBTITLE_SHORT = 'st';
const TEXTFONT_SHORT = 'tf';
const TEXTSIZE_SHORT = 'ts';
const TITLE_SHORT = 't';
const START_OF_PART_SHORTER = 'p';
const END_OF_PART_SHORTER = 'ep';

const RENDERABLE_TAGS = [COMMENT, IMAGE];

// Order of these tags is the default rendering order
export const META_TAGS = [
  TITLE,
  SUBTITLE,
  ARTIST,
  ALBUM,
  YEAR,
  COMPOSER,
  LYRICIST,
  KEY,
  CAPO,
  CHORD_STYLE,
  TEMPO,
  TIME,
  ARRANGER,
  COPYRIGHT,
  DURATION,
  SORTTITLE,
];

export const READ_ONLY_TAGS = [_KEY];

const INLINE_FONT_TAGS = [
  CHORDFONT,
  CHORDSIZE,
  CHORDCOLOUR,
  TEXTFONT,
  TEXTSIZE,
  TEXTCOLOUR,
];

const DIRECTIVES_WITH_RENDERABLE_LABEL = [
  CHORUS,
  START_OF_ABC,
  START_OF_BRIDGE,
  START_OF_CHORUS,
  START_OF_GRID,
  START_OF_LY,
  START_OF_SVG,
  START_OF_TAB,
  START_OF_TEXTBLOCK,
  START_OF_VERSE,
  START_OF_PART,
];

const ALIASES: Record<string, string> = {
  [CHORDFONT_SHORT]: CHORDFONT,
  [CHORDSIZE_SHORT]: CHORDSIZE,
  [COMMENT_SHORT]: COMMENT,
  [END_OF_BRIDGE_SHORT]: END_OF_BRIDGE,
  [END_OF_CHORUS_SHORT]: END_OF_CHORUS,
  [END_OF_GRID_SHORT]: END_OF_GRID,
  [END_OF_TAB_SHORT]: END_OF_TAB,
  [END_OF_VERSE_SHORT]: END_OF_VERSE,
  [END_OF_PART_SHORT]: END_OF_PART,
  [END_OF_PART_SHORTER]: END_OF_PART,
  [NEW_KEY_SHORT]: NEW_KEY,
  [START_OF_BRIDGE_SHORT]: START_OF_BRIDGE,
  [START_OF_CHORUS_SHORT]: START_OF_CHORUS,
  [START_OF_GRID_SHORT]: START_OF_GRID,
  [START_OF_TAB_SHORT]: START_OF_TAB,
  [START_OF_VERSE_SHORT]: START_OF_VERSE,
  [START_OF_PART_SHORT]: START_OF_PART,
  [START_OF_PART_SHORTER]: START_OF_PART,
  [SUBTITLE_SHORT]: SUBTITLE,
  [TEXTFONT_SHORT]: TEXTFONT,
  [TEXTSIZE_SHORT]: TEXTSIZE,
  [TITLE_SHORT]: TITLE,
};

const SHORT_ALIASES = Object.entries(ALIASES).reduce<Record<string, string>>((acc, [shortName, longName]) => {
  if (!(longName in acc)) {
    acc[longName] = shortName;
  }

  return acc;
}, {});

const TAG_REGEX = /^([^:\s]+)(:?\s*(.+))?$/;
const CUSTOM_META_TAG_NAME_REGEX = /^x_(.+)$/;

export function isReadonlyTag(tagName: string) {
  return READ_ONLY_TAGS.includes(tagName);
}

export const longTagName = (name: string) => {
  if (!name) {
    return name;
  }

  const sanitizedName = name.trim();

  if (sanitizedName in ALIASES) {
    return ALIASES[sanitizedName];
  }

  return sanitizedName;
};

export const shortTagName = (name: string) => {
  const longName = longTagName(name);
  return SHORT_ALIASES[longName] || longName;
};

export function isStandaloneMetadataDirectiveName(
  name: string,
  additionalMetadataDirectives: string[] = [],
): boolean {
  const sanitizedName = name.trim();
  return additionalMetadataDirectives.some((directiveName) => directiveName.trim() === sanitizedName);
}

/**
 * Represents a tag/directive. See https://www.chordpro.org/chordpro/chordpro-directives/
 */
class Tag extends AstComponent {
  static [Symbol.hasInstance](instance: unknown): boolean {
    return hasBrand(instance, TAG_BRAND);
  }

  _isMetaTag = false;

  _originalName = '';

  _name = '';

  _value = '';

  _expression: Composite | null | undefined = undefined;

  chordDefinition?: ChordDefinition;

  selector: string | null = null;

  isNegated = false;

  /**
   * The tag attributes. For example, section related tags can have a label:
   * `{start_of_verse: label="Verse 1"}`
   * @type {Record<string, string>}
   */
  attributes: Record<string, string> = {};

  constructor(
    name: string,
    value: string | null = null,
    traceInfo: TraceInfo | null = null,
    attributes: Record<string, string> = {},
    selector: string | null = null,
    isNegated = false,
  ) {
    super(traceInfo);
    this.parseNameValue(name, value);
    this.attributes = attributes;
    this.selector = selector;
    this.isNegated = isNegated;
  }

  private parseNameValue(name: string, value: string | null): void {
    if (name === 'meta') {
      this.parseMetaTag(value);
    } else {
      this.name = name;
      this.value = value || '';
    }
  }

  private parseMetaTag(value: string | null) {
    if (!value) {
      throw new Error('Expected value');
    }

    const [metaName, metaValue] = value.split(/\s(.+)/);
    this.name = metaName;
    this.value = metaValue || '';
    this._isMetaTag = true;
  }

  static parse(tag: string | Tag): Tag | null {
    if (tag instanceof Tag) {
      return tag;
    }

    return this.parseWithRegex(tag, TAG_REGEX);
  }

  static parseWithRegex(tag: string, regex: RegExp): Tag | null {
    const matches = tag.match(regex);

    if (matches !== null) {
      return new Tag(matches[1], matches[3] || null);
    }

    return null;
  }

  static parseOrFail(tag: string | Tag): Tag {
    const parsed = this.parse(tag);

    if (!parsed) {
      throw new Error(`Failed to parse ${tag}`);
    }

    return parsed;
  }

  get label() {
    const labelAttribute = this.attributes.label;

    if (labelAttribute && labelAttribute.length > 0) {
      return labelAttribute;
    }

    return this.value || '';
  }

  isSectionDelimiter(): boolean {
    return this.isSectionStart() || this.isSectionEnd();
  }

  isSectionStart(): boolean {
    const [tagType] = TagInterpreter.interpret(this.name, this.value);
    return tagType === START_TAG;
  }

  isSectionEnd(): boolean {
    const [tagType] = TagInterpreter.interpret(this.name, this.value);
    return tagType === END_TAG;
  }

  isInlineFontTag(): boolean {
    return INLINE_FONT_TAGS.includes(this.name);
  }

  /**
   * Checks whether the tag is a comment tag ({comment} or {c}).
   */
  isComment(): boolean {
    return this.name === COMMENT || this.name === COMMENT_SHORT;
  }

  /**
   * Checks whether the tag is an image tag ({image}).
   */
  isImage(): boolean {
    return this.name === IMAGE;
  }

  set name(name) {
    this._name = longTagName(name);
    this._originalName = name;
  }

  /**
   * The tag full name. When the original tag used the short name, `name` will return the full name.
   * @member
   * @type {string}
   */
  get name() {
    return this._name.trim();
  }

  /**
   * The original tag name that was used to construct the tag.
   * @member
   * @type {string}
   */
  get originalName() {
    return this._originalName.trim();
  }

  set value(value) {
    this._value = value || '';
    this._expression = undefined;
  }

  /**
   * The tag value
   * @member
   * @type {string}
   */
  get value(): string {
    return `${this._value}`.trim();
  }

  set expression(expression: Composite | null) {
    this._expression = expression;
  }

  /**
   * The value parsed as an expression, so that any `%{...}` meta expressions it contains can be
   * evaluated. Set by the parser; derived lazily for tags built by other means. `null` when the
   * value contains no meta expressions.
   * @type {Composite | null}
   */
  get expression(): Composite | null {
    if (this._expression === undefined) {
      this._expression = parseMetaValue(this.value);
    }

    return this._expression;
  }

  /**
   * Checks whether the tag value is a non-empty string.
   * @returns {boolean}
   */
  hasValue(): boolean {
    return this.value.length > 0;
  }

  hasAttributes() {
    return Object.keys(this.attributes).length > 0;
  }

  hasLabel(): boolean {
    return this.label.length > 0;
  }

  /**
   * Checks whether the tag is usually rendered inline. It currently only applies to comment tags.
   * @returns {boolean}
   */
  isRenderable(): boolean {
    return RENDERABLE_TAGS.includes(this.name) || this.hasRenderableLabel();
  }

  /**
   * Check whether this tag's label (if any) should be rendered, as applicable to tags like
   * `start_of_verse` and `start_of_chorus`.
   * See https://chordpro.org/chordpro/directives-env_chorus/, https://chordpro.org/chordpro/directives-env_verse/,
   * https://chordpro.org/chordpro/directives-env_bridge/, https://chordpro.org/chordpro/directives-env_tab/
   */
  hasRenderableLabel(): boolean {
    return (DIRECTIVES_WITH_RENDERABLE_LABEL.includes(this.name) || this.isSectionStart()) && this.hasLabel();
  }

  /**
   * Checks whether the tag is a standard meta tag, a custom meta directive (`{x_some_name}`),
   * an additional configured metadata directive, or a non-standard meta tag (`{meta: name value}`)
   * @returns {boolean}
   */
  isMetaTag(additionalMetadataDirectives: string[] = []): boolean {
    return this._isMetaTag || CUSTOM_META_TAG_NAME_REGEX.test(this.name) || META_TAGS.indexOf(this.name) !== -1 ||
      isStandaloneMetadataDirectiveName(this.name, additionalMetadataDirectives);
  }

  /**
   * Checks whether this tag is a standard meta tag, a custom meta directive (`{x_some_name}`),
   * or an additional configured metadata directive.
   * @returns {boolean}
   */
  isStandardOrCustomMetaTag(additionalMetadataDirectives: string[] = []): boolean {
    return META_TAGS.indexOf(this.name) !== -1 || CUSTOM_META_TAG_NAME_REGEX.test(this.name) ||
      isStandaloneMetadataDirectiveName(this.name, additionalMetadataDirectives);
  }

  /**
   * Returns a clone of the tag.
   * @returns {Tag} The cloned tag
   */
  clone(): Tag {
    return new Tag(this._originalName, this.value, null, this.attributes, this.selector, this.isNegated);
  }

  toString(): string {
    return `Tag(name=${this.name}, value=${this.value})`;
  }

  set({ value }: { value: string }): Tag {
    return new Tag(this._originalName, value, null, this.attributes, this.selector, this.isNegated);
  }

  setAttribute(name: string, value: string) {
    return new Tag(
      this._originalName,
      this.value,
      null,
      {
        ...this.attributes,
        [name]: value,
      },
      this.selector,
      this.isNegated,
    );
  }
}

brandPrototype(Tag.prototype, TAG_BRAND);

export default Tag;
