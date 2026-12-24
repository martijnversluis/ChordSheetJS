import ChordParsingError from './chord_parsing_error';
import Key from './key';
import { parse } from './parser/chord/peg_parser';
import { CHORD_BRAND, brandPrototype, hasBrand } from './chord_sheet/object_brand';
import { deprecate, isMinor, normalizeChordSuffix } from './utilities';

import {
  Accidental,
  ChordType,
  FLAT,
  FLAT_UNICODE,
  NUMERAL,
  NUMERIC,
  Notation,
  SHARP,
  SHARP_UNICODE,
  SOLFEGE,
  SYMBOL,
} from './constants';

export interface ChordParseOptions {
  notation?: Notation | null;
}

interface ChordProperties {
  root?: Key | null;
  suffix?: string | null;
  quality?: string | null;
  extensions?: string | null;
  bass?: Key | null;
  optional?: boolean;
}

export interface ChordConstructorOptions {
  base?: string | number | null;
  accidental?: Accidental | null;
  suffix?: string | null;
  quality?: string | null;
  extensions?: string | null;
  bassBase?: string | number | null;
  bassAccidental?: Accidental | null;
  root?: Key | null;
  bass?: Key | null;
  chordType?: ChordType | null;
  optional?: boolean;
  notation?: Notation | null;
}

/**
 * Represents a Chord, consisting of a root, suffix (quality) and bass
 */
class Chord implements ChordProperties {
  static [Symbol.hasInstance](instance: unknown): boolean {
    return hasBrand(instance, CHORD_BRAND);
  }

  bass: Key | null;

  root: Key | null;

  private _suffix: string | null;

  private _quality: string | null;

  private _extensions: string | null;

  get suffix(): string | null {
    if (this._quality !== null || this._extensions !== null) {
      return (this._quality || '') + (this._extensions || '');
    }
    return this._suffix;
  }

  get quality(): string | null {
    return this._quality;
  }

  get extensions(): string | null {
    return this._extensions;
  }

  optional: boolean;

  /**
   * Tries to parse a chord string into a chord
   * Any leading or trailing whitespace is removed first, so a chord like `  \n  E/G# \r ` is valid.
   * @param chordString the chord string, eg `Esus4/G#` or `1sus4/#3`.
   * @param {ChordParseOptions} [options] parse options
   * @param {Notation|null} [options.notation] when `'german'`, `B` is interpreted as B-flat (grade 10)
   * and `H` as B natural (grade 11), and output renders accordingly. Defaults to English semantics where
   * `B` is B natural and `H` is accepted as an alias for it.
   * @returns {Chord|null}
   */
  static parse(chordString: string, options: ChordParseOptions = {}): Chord | null {
    try {
      return this.parseOrFail(chordString, options);
    } catch (_error) {
      return null;
    }
  }

  static parseOrFail(chordString: string, options: ChordParseOptions = {}): Chord {
    const trimmedChord = chordString.trim();

    try {
      const ast = parse(trimmedChord);
      return new Chord({ ...ast, notation: options.notation ?? null });
    } catch (error) {
      const errorObj = error as Error;
      throw new ChordParsingError(`Failed parsing '${trimmedChord}': ${errorObj.message}`);
    }
  }

  /**
   * Returns a deep copy of the chord
   * @returns {Chord}
   */
  clone(): Chord {
    return this.set({});
  }

  /**
   * Converts the chord to a chord symbol, using the supplied key as a reference.
   * For example, a numeric chord `#4` with reference key `E` will return the chord symbol `A#`.
   * When the chord is already a chord symbol, it will return a clone of the object.
   * @param {Key|string|null} [referenceKey=null] the reference key. The key is required when converting a
   * numeric or numeral.
   * @returns {Chord} the chord symbol
   */
  toChordSymbol(referenceKey: Key | string | null = null): Chord {
    if (this.isChordSymbol()) return this.clone();

    const { keyObj, referenceIsMinor } = this.prepareKeyForConversion(referenceKey);

    const root = this.root?.toChordSymbol(keyObj, referenceIsMinor) || null;
    const bass = this.normalizeConvertedBass(
      this.bass?.toChordSymbol(keyObj, referenceIsMinor) || null,
      root,
    );
    const chordSymbolChord = new Chord({
      suffix: this.normalizedSuffix,
      root,
      bass,
      optional: this.optional,
    });

    return this.finalizeConvertedChord(chordSymbolChord);
  }

  /**
   * Converts the chord to a chord symbol string, using the supplied key as a reference.
   * For example, a numeric chord `#4` with reference key `E` will return the chord symbol `A#`.
   * When the chord is already a chord symbol, it will return a string version of the chord.
   * @param {Key|string|null} [referenceKey=null] the reference key. The key is required when converting a
   * numeric or numeral.
   * @returns {string} the chord symbol string
   * @see {toChordSymbol}
   */
  toChordSymbolString(referenceKey: Key | string | null = null): string {
    return this.toChordSymbol(referenceKey).toString();
  }

  /**
   * Determines whether the chord is a chord symbol
   * @returns {boolean}
   */
  isChordSymbol(): boolean {
    return this.is(SYMBOL);
  }

  /**
   * Converts the chord to a chord solfege, using the supplied key as a reference.
   * For example, a numeric chord `#4` with reference key `Mi` will return the chord symbol `La#`.
   * When the chord is already a chord solfege, it will return a clone of the object.
   * @param {Key|string|null} [referenceKey=null] the reference key. The key is required when converting a
   * numeric or numeral.
   * @returns {Chord} the chord solfege
   */
  toChordSolfege(referenceKey: Key | string | null = null): Chord {
    if (this.isChordSolfege()) return this.clone();

    const { keyObj, referenceIsMinor } = this.prepareKeyForConversion(referenceKey);

    const root = this.root?.toChordSolfege(keyObj, referenceIsMinor) || null;
    const bass = this.normalizeConvertedBass(
      this.bass?.toChordSolfege(keyObj, referenceIsMinor) || null,
      root,
    );
    const chordSolfegeChord = new Chord({
      suffix: this.normalizedSuffix,
      root,
      bass,
      optional: this.optional,
    });

    return this.finalizeConvertedChord(chordSolfegeChord);
  }

  /**
   * Converts the chord to a chord solfege string, using the supplied key as a reference.
   * For example, a numeric chord `#4` with reference key `E` will return the chord solfege `A#`.
   * When the chord is already a chord solfege, it will return a string version of the chord.
   * @param {Key|string|null} [referenceKey=null] the reference key. The key is required when converting a
   * numeric or numeral.
   * @returns {string} the chord solfege string
   * @see {toChordSolfege}
   */
  toChordSolfegeString(referenceKey: Key | string | null = null): string {
    return this.toChordSolfege(referenceKey).toString();
  }

  /**
   * Determines whether the chord is a chord solfege
   * @returns {boolean}
   */
  isChordSolfege(): boolean {
    return this.is(SOLFEGE);
  }

  /**
   * Converts the chord to a numeric chord, using the supplied key as a reference.
   * For example, a chord symbol A# with reference key E will return the numeric chord #4.
   * @param {Key|string|null} [referenceKey=null] the reference key. The key is required when converting a chord symbol
   * @returns {Chord} the numeric chord
   */
  toNumeric(referenceKey: Key | string | null = null): Chord {
    if (this.isNumeric()) {
      return this.clone();
    }

    if (this.isNumeral()) {
      return this.transform((key) => key.toNumeric());
    }

    let keyObj: Key | null = Key.wrap(referenceKey);

    if (keyObj && keyObj.isMinor()) {
      keyObj = keyObj.relativeMajor;
    }

    return new Chord({
      suffix: normalizeChordSuffix(this.suffix),
      root: this.root?.toNumeric(keyObj) || null,
      bass: this.bass?.toNumeric(keyObj) || null,
      ...(this.optional ? { optional: true } : {}),
    });
  }

  /**
   * Converts the chord to a numeral chord, using the supplied key as a reference.
   * For example, a chord symbol A# with reference key E will return the numeral chord #IV.
   * @param {Key|string|null} [referenceKey=null] the reference key. The key is required when converting a chord symbol
   * @returns {Chord} the numeral chord
   */
  toNumeral(referenceKey: Key | string | null = null): Chord {
    if (this.isNumeral()) {
      return this.clone();
    }

    if (this.isNumeric()) {
      return this.transform((key) => key.toNumeral());
    }

    let keyObj: Key | null = Key.wrap(referenceKey);

    if (keyObj && keyObj.isMinor()) {
      keyObj = keyObj.relativeMajor;
    }

    return new Chord({
      suffix: normalizeChordSuffix(this.suffix),
      root: (keyObj && this.root) ? this.root.toNumeral(keyObj) : null,
      bass: this.bass?.toNumeral(keyObj) || null,
      ...(this.optional ? { optional: true } : {}),
    });
  }

  /**
   * Converts the chord to a numeral chord string, using the supplied kye as a reference.
   * For example, a chord symbol A# with reference key E will return the numeral chord #4.
   * @param {Key|string|null} [referenceKey=null] the reference key. The key is required when converting a chord symbol
   * @returns {string} the numeral chord string
   * @see {toNumeral}
   */
  toNumeralString(referenceKey: Key | string | null = null): string {
    return this.toNumeral(referenceKey).toString();
  }

  /**
   * Determines whether the chord is numeric
   * @returns {boolean}
   */
  isNumeric(): boolean {
    return this.is(NUMERIC);
  }

  /**
   * Converts the chord to a numeric chord string, using the supplied kye as a reference.
   * For example, a chord symbol A# with reference key E will return the numeric chord #4.
   * @param {Key|string|null} [referenceKey=null] the reference key. The key is required when converting a chord symbol
   * @returns {string} the numeric chord string
   * @see {toNumeric}
   */
  toNumericString(referenceKey: Key | string | null = null): string {
    return this.toNumeric(referenceKey).toString();
  }

  /**
   * Determines whether the chord is a numeral
   * @returns {boolean}
   */
  isNumeral(): boolean {
    return this.is(NUMERAL);
  }

  /**
   * Converts the chord to a string, eg `Esus4/G#` or `1sus4/#3`
   * @param {Object} [configuration={}] options
   * @param {boolean} [configuration.useUnicodeModifier=false] Whether or not to use unicode modifiers.
   * This will make `#` (sharp) look like `♯` and `b` (flat) look like `♭`
   * @returns {string} the chord string
   */
  toString({ useUnicodeModifier = false } = {}): string {
    const suffix = this.unicodeSuffix(useUnicodeModifier);
    const { root, suffix: renderedSuffix } = this.renderRoot(suffix, useUnicodeModifier);
    let chordString = root + renderedSuffix;
    if (this.bass) chordString = `${chordString}/${this.bass.toString({ useUnicodeModifier })}`;
    if (this.optional) chordString = `(${chordString})`;
    return chordString;
  }

  private unicodeSuffix(useUnicodeModifier: boolean): string {
    const suffix = this.suffix || '';
    if (!useUnicodeModifier) return suffix;
    return suffix.replace(/#(?=\d)/g, '\u266f').replace(/b(?=\d)/g, '\u266d');
  }

  private renderRoot(suffix: string, useUnicodeModifier: boolean): { root: string; suffix: string } {
    if (!this.root) return { root: '', suffix };
    const showMinor = suffix[0] !== 'm';
    const rootString = this.root.toString({ showMinor, useUnicodeModifier });
    if (this.root.is(NUMERAL) && this.isMinor()) {
      const remainingSuffix = suffix.startsWith('m') ? suffix.substring(1) : suffix;
      return { root: rootString.toLowerCase(), suffix: remainingSuffix };
    }
    return { root: rootString, suffix };
  }

  /**
   * Normalizes the chord root and bass notes:
   * - Fab becomes Mi
   * - Dob becomes Si
   * - Si# becomes Do
   * - Mi# becomes Fa
   * - Fb becomes E
   * - Cb becomes B
   * - B# becomes C
   * - E# becomes F
   * - 4b becomes 3
   * - 1b becomes 7
   * - 7# becomes 1
   * - 3# becomes 4
   *
   * Besides that it normalizes the suffix if `normalizeSuffix` is `true`.
   * For example, `sus2` becomes `2`, `sus4` becomes `sus`.
   * All suffix normalizations can be found in `src/normalize_mappings/suffix-mapping.txt`.
   *
   * Bass notes are spelled by their distance from the root. The third of E is G#, so `E/Ab` becomes `E/G#`,
   * whatever the key is. The type of chord decides between a sharp fourth and a flat fifth: `C/Gb` becomes
   * `C/F#`, and `Em/A#` becomes `Em/Bb`.
   * @param {Key|string} [key=null] the key to normalize to
   * @param {Object} [options={}] options
   * @param {boolean} [options.normalizeSuffix=true] whether to normalize the chord suffix after transposing
   * @returns {Chord} the normalized chord
   */
  normalize(key: Key | string | null = null, { normalizeSuffix = true }: { normalizeSuffix?: boolean; } = {}): Chord {
    const suffix = normalizeSuffix ? normalizeChordSuffix(this.suffix) : this.suffix;
    let normalizedRoot = this.root;

    if (this.root) {
      normalizedRoot = this.root.normalize();
      if (key) normalizedRoot = normalizedRoot.normalizeEnharmonics(key);
    }

    return this.set({
      suffix,
      root: normalizedRoot,
      bass: this.bass ? this.bass.normalize().respellAsBass(normalizedRoot, suffix) : null,
    });
  }

  /**
   * Switches to the specified accidental
   * @param newAccidental the accidental to use: `'#'` or `'b'`
   * @returns {Chord} the new, changed chord
   */
  useAccidental(newAccidental: Accidental): Chord {
    return this.transform((key) => key.useAccidental(newAccidental));
  }

  preferAccidental(newAccidental: Accidental): Chord {
    return this.transform((key) => key.preferAccidental(newAccidental));
  }

  /**
   * @deprecated Use useAccidental instead
   */
  useModifier(newAccidental: Accidental): Chord {
    deprecate('useModifier is deprecated, use useAccidental instead');
    return this.useAccidental(newAccidental);
  }

  /**
   * Transposes the chord up by 1 semitone. Eg. A becomes A#, Eb becomes E
   * @returns {Chord} the new, transposed chord
   */
  transposeUp(): Chord {
    return this.transform((key) => key.transposeUp());
  }

  /**
   * Transposes the chord down by 1 semitone. Eg. A# becomes A, E becomes Eb
   * @returns {Chord} the new, transposed chord
   */
  transposeDown(): Chord {
    return this.transform((key) => key.transposeDown());
  }

  /**
   * Transposes the chord by the specified number of semitones
   * @param delta de number of semitones
   * @returns {Chord} the new, transposed chord
   */
  transpose(delta: number): Chord {
    return this.transform((key) => key.transpose(delta));
  }

  transposeInKey(delta: number, sourceKey: Key, targetKey: Key): Chord {
    const transposed = this.transpose(delta);
    const root = this.transposeRootInKey(transposed.root, sourceKey, targetKey);
    return transposed.set({ root, bass: transposed.bass?.respellAsBass(root, this.suffix) || null });
  }

  private transposeRootInKey(transposedRoot: Key | null, sourceKey: Key, targetKey: Key): Key | null {
    let root = transposedRoot && this.root?.isDiatonicInContext(sourceKey) ?
      transposedRoot.respellForTransposition(this.root, sourceKey, targetKey) :
      transposedRoot;
    root = root?.normalize().normalizeEnharmonics(targetKey) || null;
    return root && targetKey.accidental ? root.preferAccidental(targetKey.accidental) : root;
  }

  constructor(options: ChordConstructorOptions) {
    this._quality = options.quality ?? null;
    this._extensions = options.extensions ?? null;
    this._suffix = options.suffix ?? null;
    this.optional = options.optional ?? false;

    this.root = Chord.determineRoot({ ...options, suffix: this.suffix });
    this.bass = Chord.determineBass(options);
  }

  equals(otherChord: Chord): boolean {
    return this.suffix === otherChord.suffix &&
      this.optional === otherChord.optional &&
      Key.equals(this.root, otherChord.root) &&
      Key.equals(this.bass, otherChord.bass);
  }

  static determineRoot(options: ChordConstructorOptions & { suffix?: string | null }): Key | null {
    const {
      root, base, accidental, suffix, chordType, notation,
    } = options;
    if (root) return root;
    if (!base) return null;
    if (!chordType) throw new Error('Can\'t resolve at this point without a chord type');

    return Key.resolve({
      key: base,
      keyType: chordType,
      minor: isMinor(base, chordType, suffix ?? null),
      accidental: Chord.normalizeAccidental(accidental),
      preferredNotation: notation ?? null,
    });
  }

  static determineBass(options: ChordConstructorOptions): Key | null {
    const {
      bass, bassBase, bassAccidental, chordType, notation,
    } = options;
    if (bass) return bass;
    if (!bassBase) return null;
    if (!chordType) throw new Error('Can\'t resolve at this point without a chord type');

    return Key.resolve({
      key: bassBase,
      accidental: Chord.normalizeAccidental(bassAccidental),
      minor: false,
      keyType: chordType,
      preferredNotation: notation ?? null,
    });
  }

  private static normalizeAccidental(accidental: string | null | undefined): Accidental | null {
    if (accidental === FLAT_UNICODE) return FLAT;
    if (accidental === SHARP_UNICODE) return SHARP;
    return (accidental as Accidental | null | undefined) ?? null;
  }

  isMinor(): boolean {
    return this.root?.isMinor() || false;
  }

  makeMinor(): Chord {
    return this.set({
      root: this.root?.makeMinor() || null,
    });
  }

  set(properties: ChordProperties): Chord {
    const suffixProps = this.determineSuffixProps(properties);

    return new Chord(
      {
        root: this.root?.clone() || null,
        ...suffixProps,
        bass: this.bass?.clone() || null,
        ...(this.optional ? { optional: true } : {}),
        ...properties,
      },
    );
  }

  private determineSuffixProps(
    properties: ChordProperties,
  ): { suffix?: string | null; quality?: string | null; extensions?: string | null } {
    if ('suffix' in properties) {
      return { suffix: properties.suffix, quality: null, extensions: null };
    }

    if ('quality' in properties || 'extensions' in properties) {
      return {
        quality: properties.quality ?? this._quality,
        extensions: properties.extensions ?? this._extensions,
      };
    }

    if (this._quality !== null || this._extensions !== null) {
      return { quality: this._quality, extensions: this._extensions };
    }

    return { suffix: this._suffix };
  }

  private is(type: ChordType): boolean {
    return (!this.root || this.root.is(type)) && (!this.bass || this.bass.is(type));
  }

  private transform(transformFunc: (_key: Key) => Key): Chord {
    return this.set({
      root: this.root ? transformFunc(this.root) : null,
      bass: this.bass ? transformFunc(this.bass) : null,
    });
  }

  private get normalizedSuffix(): string | null {
    return this.suffix ? normalizeChordSuffix(this.suffix) : null;
  }

  private prepareKeyForConversion(
    referenceKey: Key | string | null,
  ): { keyObj: Key | null; referenceIsMinor: boolean } {
    const wrappedKey = Key.wrap(referenceKey);
    const referenceIsMinor = wrappedKey?.isMinor() || false;
    const keyObj = referenceIsMinor ?
      wrappedKey?.relativeMajor.normalize().normalizeEnharmonics(wrappedKey) || null :
      wrappedKey;
    return { keyObj, referenceIsMinor };
  }

  private normalizeConvertedBass(bass: Key | null, root: Key | null): Key | null {
    if (!bass || !root || this.bass?.isNumeric() || this.bass?.isNumeral()) return bass;
    return bass.normalize().respellAsBass(root, this.suffix);
  }

  private finalizeConvertedChord(chord: Chord): Chord {
    return this.root?.isMinor() ? chord.makeMinor() : chord;
  }
}

brandPrototype(Chord.prototype, CHORD_BRAND);

export default Chord;
