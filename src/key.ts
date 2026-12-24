/* eslint-disable max-lines */

import ENHARMONIC_MAPPING from './normalize_mappings/enharmonic-normalize';
import { HALF_STEP, bassScaleDegrees } from './bass_spelling';
import { KEY_BRAND, brandPrototype, hasBrand } from './chord_sheet/object_brand';
import {
  germanBLookupAccidental,
  isGermanNote,
  keyToPitchClass,
  pitchClassToKey,
  resolveNotation,
  scaleDegreeBetween,
  spellPitchForScaleDegree,
} from './note_spelling';

import {
  Accidental,
  ChordType,
  FLAT,
  FLAT_UNICODE,
  GERMAN,
  MAJOR,
  MINOR,
  NO_ACCIDENTAL,
  NUMERAL,
  NUMERIC,
  Notation,
  ROMAN_NUMERALS,
  SHARP,
  SHARP_UNICODE,
  SOLFEGE,
  SYMBOL,
} from './constants';

import { deprecate } from './utilities';

const regexes: Record<ChordType, RegExp> = {
  symbol: /^(?<key>((?<note>[A-Ha-h])(?<accidental>#|b)?))(?<minor>m)?$/,
  solfege: /^(?<key>((?<note>Do|Re|Mi|Fa|Sol|La|Si|do|re|mi|fa|sol|la|si)(?<accidental>#|b)?))(?<minor>m)?$/,
  numeric: /^(?<key>(?<accidental>#|b)?(?<note>[1-7]))(?<minor>m)?$/,
  numeral: /^(?<key>(?<accidental>#|b)?(?<note>I{1,3}|IV|VI{0,2}|i{1,3}|iv|vi{0,2}))$/,
};

interface KeyProperties {
  grade?: number | null;
  number?: number | null;
  type?: ChordType;
  minor?: boolean;
  accidental?: Accidental | null;
  referenceKeyGrade?: number | null;
  referenceKeyMode?: string | null;
  preferredAccidental?: Accidental | null;
  explicitAccidental?: boolean;
  contextualSpelling?: boolean;
  sequenceSpelling?: boolean;
  transposedFromOriginal?: boolean;
  preferredNotation?: Notation | null;
}

const KEY_TYPES: ChordType[] = [SYMBOL, SOLFEGE, NUMERIC, NUMERAL];
const NATURAL_MINORS = [1, 2, 3, 4, 5, 8, 9, 10];
const NO_FLAT_GRADES = [4, 11];
const NO_FLAT_NUMBERS = [1, 4];
const NO_SHARP_GRADES = [5, 0];
const NO_SHARP_NUMBERS = [3, 7];
const PREFERS_FLAT_NUMBERS = [2, 3, 10];

interface ConstructorOptions {
  grade?: number | null;
  number?: number | null;
  minor: boolean;
  type: ChordType;
  accidental: Accidental | null;
  referenceKeyGrade?: number | null;
  referenceKeyMode?: string | null;
  originalKeyString?: string | null;
  preferredAccidental: Accidental | null;
  explicitAccidental?: boolean;
  contextualSpelling?: boolean;
  sequenceSpelling?: boolean;
  transposedFromOriginal?: boolean;
  preferredNotation?: Notation | null;
}

/**
 * Represents a key, such as Eb (symbol), #3 (numeric) or VII (numeral).
 *
 * The only function considered public API is `Key.distance`
 */
class Key implements KeyProperties {
  static [Symbol.hasInstance](instance: unknown): boolean {
    return hasBrand(instance, KEY_BRAND);
  }

  grade: number | null;

  number: number | null = null;

  accidental: Accidental | null;

  type: ChordType;

  get unicodeAccidental(): string | null {
    switch (this.accidental) {
      case FLAT:
        return '\u266d';
      case SHARP:
        return '\u266f';
      default:
        return null;
    }
  }

  /** @deprecated Use unicodeAccidental instead */
  get unicodeModifier(): string | null {
    deprecate('unicodeModifier is deprecated, use unicodeAccidental instead');
    return this.unicodeAccidental;
  }

  /** @deprecated Use accidental instead */
  get modifier(): Accidental | null {
    deprecate('modifier is deprecated, use accidental instead');
    return this.accidental;
  }

  /** @deprecated Use preferredAccidental instead */
  get preferredModifier(): Accidental | null {
    deprecate('preferredModifier is deprecated, use preferredAccidental instead');
    return this.preferredAccidental;
  }

  minor = false;

  referenceKeyGrade: number | null = null;

  referenceKeyMode: string | null = null;

  originalKeyString: string | null = null;

  preferredAccidental: Accidental | null;

  explicitAccidental = false;

  contextualSpelling = false;

  sequenceSpelling = false;

  transposedFromOriginal = false;

  preferredNotation: Notation | null = null;

  static parse(keyString: string | null): null | Key {
    if (!keyString) return null;

    const trimmed = keyString.trim()
      .replaceAll(FLAT_UNICODE, FLAT)
      .replaceAll(SHARP_UNICODE, SHARP);
    if (!trimmed) return null;

    for (let i = 0, count = KEY_TYPES.length; i < count; i += 1) {
      const resolvedKey = this.parseAsType(trimmed, KEY_TYPES[i]);

      if (resolvedKey) return resolvedKey;
    }

    return null;
  }

  static parseAsType(trimmed: string, keyType: ChordType) {
    const match = trimmed.match(regexes[keyType]);

    if (!match) return null;

    const { minor, note, accidental } = match.groups as { minor?: string, note: string, accidental?: Accidental };

    return this.resolve({
      key: note,
      keyType,
      minor: minor || false,
      accidental: accidental || null,
      preferredNotation: keyType === SYMBOL && isGermanNote(note) ? GERMAN : null,
    });
  }

  /* eslint-disable-next-line max-lines-per-function */
  static resolve(
    {
      key, keyType, minor, accidental, preferredNotation,
    }: {
      key: string | number,
      keyType: ChordType,
      minor: string | boolean,
      accidental: Accidental | null,
      preferredNotation?: Notation | null,
    },
  ): Key | null {
    const keyString = `${key}`;
    const isMinor = this.isMinor(keyString, keyType, minor);
    const notation = resolveNotation(keyString, preferredNotation);
    const lookupAccidental = germanBLookupAccidental(keyString, accidental, notation) ?? accidental;
    const grade = (keyType === SYMBOL || keyType === SOLFEGE) ?
      keyToPitchClass(keyString, lookupAccidental || NO_ACCIDENTAL, keyType, isMinor) :
      null;

    if (grade !== null) {
      return new Key({
        grade: 0,
        minor: isMinor,
        type: keyType,
        accidental: accidental || null,
        preferredAccidental: accidental || null,
        referenceKeyGrade: grade,
        originalKeyString: keyString,
        preferredNotation: notation,
      });
    }

    return new Key({
      number: this.getNumberFromKey(keyString, keyType),
      minor: isMinor,
      type: keyType,
      accidental: accidental || null,
      preferredAccidental: accidental || null,
      originalKeyString: keyString,
    });
  }

  static getNumberFromKey(keyString: string, keyType: ChordType) {
    if (keyType === NUMERIC) {
      return parseInt(keyString, 10);
    }

    const uppercaseKey = keyString.toUpperCase();
    return ROMAN_NUMERALS.findIndex((numeral) => uppercaseKey === numeral) + 1;
  }

  static keyWithAccidental(key: string, accidental: Accidental | null, type: ChordType): string {
    const normalizedKey = key.toUpperCase();
    const accidentalString = accidental || '';

    if (type === SOLFEGE) {
      return `${key.charAt(0).toUpperCase() + key.slice(1).toLowerCase()}${accidentalString}`;
    }

    if (type === SYMBOL) {
      return `${normalizedKey}${accidentalString}`;
    }

    return `${accidentalString}${normalizedKey}`;
  }

  /** @deprecated Use keyWithAccidental instead */
  static keyWithModifier(key: string, accidental: Accidental | null, type: ChordType): string {
    deprecate('keyWithModifier is deprecated, use keyWithAccidental instead');
    return this.keyWithAccidental(key, accidental, type);
  }

  static isMinor(key: string, keyType: ChordType, minor: string | undefined | boolean) {
    switch (keyType) {
      case 'numeral':
        return key.toLowerCase() === key;
      default:
        switch (typeof minor) {
          case 'string':
            return minor === 'm' || minor.toLowerCase() === 'min';
          case 'boolean':
            return minor;
          default:
            return false;
        }
    }
  }

  static parseOrFail(keyString: string | null): Key {
    const parsed = this.parse(keyString);

    if (!parsed) throw new Error(`Failed to parse ${keyString}`);

    return parsed;
  }

  static wrap(keyStringOrObject: Key | string | null): Key | null {
    if (keyStringOrObject instanceof Key) return keyStringOrObject;

    if (keyStringOrObject === null) return null;

    return this.parse(keyStringOrObject);
  }

  static wrapOrFail(keyStringOrObject: Key | string | null = null): Key {
    if (keyStringOrObject === null) throw new Error('Unexpected null key');

    const wrapped = this.wrap(keyStringOrObject);

    if (wrapped === null) throw new Error(`Failed: invalid key ${keyStringOrObject}`);

    return wrapped;
  }

  static toString(keyStringOrObject: Key | string) {
    return `${Key.wrapOrFail(keyStringOrObject)}`;
  }

  /**
   * Calculates the distance in semitones between one key and another.
   * @param {Key | string} oneKey the key
   * @param {Key | string} otherKey the other key
   * @return {number} the distance in semitones
   */
  static distance(oneKey: Key | string, otherKey: Key | string): number {
    return this.wrapOrFail(oneKey).distanceTo(otherKey);
  }

  // eslint-disable-next-line complexity
  constructor(
    {
      grade = null, number = null, minor, type, accidental, referenceKeyGrade = null,
      referenceKeyMode = null, originalKeyString = null, preferredAccidental = null,
      explicitAccidental = false, contextualSpelling = false, sequenceSpelling = false,
      transposedFromOriginal = false, preferredNotation = null,
    }: ConstructorOptions,
  ) {
    this.grade = grade;
    this.number = number;
    this.minor = minor;
    this.type = type;
    this.accidental = accidental;
    this.preferredAccidental = preferredAccidental;
    this.referenceKeyGrade = referenceKeyGrade;
    this.referenceKeyMode = referenceKeyMode;
    this.originalKeyString = originalKeyString;
    this.explicitAccidental = explicitAccidental;
    Object.assign(this, { contextualSpelling, sequenceSpelling, transposedFromOriginal });
    this.preferredNotation = preferredNotation;
  }

  distanceTo(otherKey: Key | string): number {
    const otherKeyObj = Key.wrapOrFail(otherKey);
    return Key.shiftGrade(otherKeyObj.effectiveGrade - this.effectiveGrade);
  }

  get effectiveGrade(): number {
    if (this.grade === null) {
      throw new Error('Cannot calculate effectiveGrade without a grade');
    }

    return Key.shiftGrade(this.grade + (this.referenceKeyGrade || 0));
  }

  isMinor(): boolean {
    return this.minor;
  }

  makeMinor(): Key {
    return this.set({ minor: true });
  }

  get relativeMajor(): Key {
    return this.changeGrade(+3).set({ minor: false });
  }

  get relativeMinor(): Key {
    return this.changeGrade(-3).set({ minor: true });
  }

  toMajor(): Key {
    if (this.isMinor()) {
      return this.transpose(3).set({ minor: false });
    }

    return this.clone();
  }

  clone(): Key {
    return this.set({});
  }

  private ensureGrade() {
    if (this.grade === null) this.calculateGradeFromNumber();
  }

  private calculateGradeFromNumber() {
    if (this.number === null) throw new Error('Cannot calculate grade, number is null');
    this.grade = keyToPitchClass(this.number.toString(), this.accidental || NO_ACCIDENTAL, NUMERIC, this.isMinor());
    this.number = null;
  }

  toChordSymbol(key: Key | string | null, referenceKeyWasMinor = false): Key {
    if (this.isChordSymbol()) return this.clone();
    return this.convertToChordType(key, SYMBOL, referenceKeyWasMinor);
  }

  toChordSolfege(key: Key | string | null, referenceKeyWasMinor = false): Key {
    if (this.isChordSolfege()) return this.clone();
    return this.convertToChordType(key, SOLFEGE, referenceKeyWasMinor);
  }

  private convertToChordType(key: Key | string | null, type: ChordType, referenceKeyWasMinor: boolean): Key {
    const { accidental } = this;
    const keyObj = Key.wrapOrFail(key);
    const scaleDegree = this.explicitAccidental ? null : this.currentScaleDegree;
    this.rebaseNumeralGradeForMajorReference(referenceKeyWasMinor);
    this.ensureGrade();

    const minorResult = this.handleMinorKeyConversion(keyObj, referenceKeyWasMinor);
    if (minorResult) {
      return scaleDegree ? minorResult.spellScaleDegree(keyObj, scaleDegree, type) : minorResult;
    }

    const converted = this.set({
      referenceKeyGrade: (this.isChordSymbol() || this.isChordSolfege()) ?
        this.effectiveGrade :
        Key.shiftGrade(this.effectiveGrade + keyObj.effectiveGrade),
      grade: 0,
      type,
      accidental: null,
      preferredAccidental: accidental || keyObj.accidental,
    });

    if (scaleDegree) return converted.spellScaleDegree(keyObj, scaleDegree, type);

    const normalized = converted.normalizeEnharmonics(keyObj);
    return accidental ? normalized.set({ preferredAccidental: accidental, accidental: null }) : normalized;
  }

  isDiatonicInContext(context: Key): boolean {
    if (!(this.isChordSymbol() || this.isChordSolfege())) return false;

    const { type } = this;
    const contextNote = context.set({ type, preferredNotation: null }).note;
    const sourceNote = this.set({ type, preferredNotation: null }).note;
    const degree = scaleDegreeBetween(contextNote, sourceNote, type);
    if (!degree) return false;

    const intervals = context.isMinor() ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
    return this.effectiveGrade === Key.shiftGrade(context.effectiveGrade + intervals[degree - 1]);
  }

  respellForTransposition(source: Key, sourceContext: Key, targetContext: Key): Key {
    if (this.explicitAccidental || !(this.isChordSymbol() || this.isChordSolfege())) return this.clone();

    const { type } = this;
    const sourceContextNote = sourceContext.set({ type, preferredNotation: null }).note;
    const sourceNote = source.set({ type, preferredNotation: null }).note;
    const degree = scaleDegreeBetween(sourceContextNote, sourceNote, type);
    if (!degree) return this.clone();

    const targetContextNote = targetContext.set({ type, preferredNotation: null }).note;
    const spelling = spellPitchForScaleDegree({
      context: targetContextNote,
      degree,
      pitchClass: this.effectiveGrade,
      type,
    });
    if (!spelling) return this.clone();

    return Key.parseOrFail(spelling).set({
      contextualSpelling: true,
      minor: this.minor,
      preferredNotation: this.preferredNotation,
      type,
    });
  }

  respellAsScaleDegree(context: Key | string, scaleDegree: number): Key {
    if (this.explicitAccidental) return this.clone();
    return this.spellScaleDegree(Key.wrapOrFail(context), scaleDegree, this.type, true);
  }

  /**
   * Spells the bass of a chord by its distance from the root, whatever its spelling was.
   * Without a root there is nothing to go by, and numbers and numerals say their distance to the key.
   * Half a step above the root the name depends on where the bass goes next (F, F#, G or G, Gb, F), so it is kept.
   */
  respellAsBass(root: Key | null, suffix: string | null): Key {
    const isNote = (key: Key) => key.isChordSymbol() || key.isChordSolfege();
    if (!root || this.explicitAccidental || !isNote(this) || !isNote(root)) return this.clone();

    const semitones = Key.shiftGrade(this.effectiveGrade - root.effectiveGrade);
    if (semitones === HALF_STEP) return this.clone();

    const context = root.set({ type: this.type, preferredNotation: null }).note;
    const spelling = bassScaleDegrees(semitones, suffix || '', root.isMinor())
      .map((degree) => spellPitchForScaleDegree({
        context, degree, pitchClass: this.effectiveGrade, type: this.type,
      }))
      .find((candidate) => candidate !== null);

    return spelling ? this.withContextualSpelling(spelling, this.type) : this.normalizeEnharmonics(root);
  }

  private spellScaleDegree(
    context: Key,
    scaleDegree: number,
    type: ChordType,
    sequenceSpelling = false,
  ): Key {
    const contextNote = context.set({ type, preferredNotation: null }).note;
    const spelling = spellPitchForScaleDegree({
      context: contextNote,
      degree: scaleDegree,
      pitchClass: this.effectiveGrade,
      type,
    });
    if (!spelling) return this.normalizeEnharmonics(context);

    return this.withContextualSpelling(spelling, type, sequenceSpelling);
  }

  private withContextualSpelling(spelling: string, type: ChordType, sequenceSpelling = false): Key {
    return Key.parseOrFail(spelling).set({
      contextualSpelling: true,
      sequenceSpelling,
      minor: this.minor,
      preferredNotation: this.preferredNotation,
      type,
    });
  }

  private get currentScaleDegree(): number | null {
    if (!(this.isNumeric() || this.isNumeral())) return null;

    const current = this.toString({ showMinor: false }).replace('#', '').replace('b', '');
    return Key.getNumberFromKey(current, this.type);
  }

  private rebaseNumeralGradeForMajorReference(referenceKeyWasMinor: boolean) {
    if (referenceKeyWasMinor || !this.minor || !this.originalKeyString || this.transposedFromOriginal) return;
    const num = Key.getNumberFromKey(this.originalKeyString, this.type);
    const grade = num ? keyToPitchClass(num.toString(), this.accidental || NO_ACCIDENTAL, NUMERIC, false) : null;
    if (grade === null) return;
    this.grade = grade;
    this.number = null;
  }

  private handleMinorKeyConversion(keyObj: Key, referenceKeyWasMinor: boolean): Key | null {
    if (!(this.isNumeral() || this.isNumeric()) || !referenceKeyWasMinor) return null;
    // In minor keys, degree 6 with 'm' quality maps to the tonic (i)
    if (this.grade === 8) return keyObj.relativeMinor;
    if (this.grade === 7) return keyObj.relativeMinor.changeGrade(-1);
    if (this.grade === 9) return keyObj.relativeMinor.changeGrade(+1);
    return null;
  }

  toChordSymbolString(key: Key): string {
    return this.toChordSymbol(key).toString();
  }

  toChordSolfegeString(key: Key): string {
    return this.toChordSolfege(key).toString();
  }

  is(type: ChordType): boolean {
    return this.type === type;
  }

  isNumeric(): boolean {
    return this.is(NUMERIC);
  }

  isChordSymbol(): boolean {
    return this.is(SYMBOL);
  }

  isChordSolfege(): boolean {
    return this.is(SOLFEGE);
  }

  isNumeral(): boolean {
    return this.is(NUMERAL);
  }

  equals(otherKey: Key): boolean {
    return this.grade === otherKey.grade &&
      this.number === otherKey.number &&
      this.accidental === otherKey.accidental &&
      this.preferredAccidental === otherKey.preferredAccidental &&
      this.type === otherKey.type &&
      this.minor === otherKey.minor;
  }

  static equals(oneKey: Key | null, otherKey: Key | null) {
    if (oneKey === null) {
      return otherKey === null;
    }

    if (otherKey === null) {
      return false;
    }

    return oneKey.equals(otherKey);
  }

  toNumeric(key: Key | string | null = null): Key {
    if (this.isNumeric()) {
      return this.clone();
    }

    if (this.isNumeral()) {
      return this.set({ type: NUMERIC });
    }

    const referenceKey = Key.wrapOrFail(key);
    const referenceKeyGrade = referenceKey.effectiveGrade;
    const referenceKeyMode = referenceKey.minor ? MINOR : MAJOR;
    const grade = Key.shiftGrade(this.effectiveGrade - referenceKeyGrade);
    let preferredAccidental = referenceKey.accidental;

    if (PREFERS_FLAT_NUMBERS.includes(grade)) {
      preferredAccidental = FLAT;
    }

    return this.set({
      type: NUMERIC,
      grade: Key.shiftGrade(this.effectiveGrade - referenceKeyGrade),
      referenceKeyGrade: 0,
      accidental: null,
      preferredAccidental,
      referenceKeyMode,
    });
  }

  toNumericString(key: Key | null = null): string {
    return this.toNumeric(key).toString();
  }

  toNumeral(key: Key | string | null = null): Key {
    if (this.isNumeral()) {
      return this.clone();
    }

    if (this.isNumeric()) {
      return this.set({ type: NUMERAL });
    }

    const referenceKey = Key.wrapOrFail(key);
    const referenceKeyGrade = referenceKey.effectiveGrade;
    const referenceKeyMode = referenceKey.minor ? MINOR : MAJOR;
    const grade = Key.shiftGrade(this.effectiveGrade - referenceKeyGrade);
    let preferredAccidental = referenceKey.accidental;

    if (PREFERS_FLAT_NUMBERS.includes(grade)) {
      preferredAccidental = FLAT;
    }

    return this.set({
      type: NUMERAL,
      grade: Key.shiftGrade(this.effectiveGrade - referenceKeyGrade),
      referenceKeyGrade: 0,
      accidental: null,
      preferredAccidental,
      referenceKeyMode,
    });
  }

  toNumeralString(key: Key | null = null): string {
    return this.toNumeral(key).toString();
  }

  toString({ showMinor = true, useUnicodeModifier = false } = {}): string {
    let { note } = this;

    if (useUnicodeModifier) {
      note = note.replace('#', '\u266f').replace('b', '\u266d');
    }

    return `${note}${showMinor ? this.minorSign : ''}`;
  }

  get note(): string {
    if (this.grade === null) {
      return this.getNoteForNumber();
    }

    if ((this.isChordSymbol() || this.isChordSolfege()) && this.referenceKeyGrade === null) {
      throw new Error('Not possible, reference key grade is null');
    }

    let { minor } = this;

    if (this.referenceKeyMode) {
      minor = this.referenceKeyMode === MINOR;
    }

    const rendered = pitchClassToKey({
      type: this.type,
      accidental: this.accidental,
      preferredAccidental: this.preferredAccidental,
      pitchClass: this.effectiveGrade,
      minor,
    });

    return this.applyGermanRendering(rendered);
  }

  private applyGermanRendering(rendered: string): string {
    if (this.preferredNotation !== GERMAN || !this.isChordSymbol()) return rendered;
    if (this.accidental === null && this.effectiveGrade === 10) return 'B';
    if (rendered === 'B') return 'H';
    return rendered;
  }

  private getNoteForNumber() {
    if (this.number === null) throw new Error('Not possible, grade and number are null');

    if (this.isNumeric()) {
      return `${this.accidental || ''}${this.number}`;
    }

    const numeral = ROMAN_NUMERALS[this.number - 1];
    return `${this.accidental || ''}${this.isMinor() ? numeral.toLowerCase() : numeral}`;
  }

  get minorSign() {
    if (!this.minor) return '';

    switch (this.type) {
      case SYMBOL:
        return 'm';
      case SOLFEGE:
        return 'm';
      case NUMERIC:
        return this.isNaturalMinor() ? '' : 'm';
      default:
        return '';
    }
  }

  private isNaturalMinor() {
    this.ensureGrade();

    if (!this.grade) {
      throw new Error('Expected grade to be set, but it is is still empty.');
    }

    return NATURAL_MINORS.includes(this.grade);
  }

  transpose(delta: number): Key {
    if (delta === 0) return this;

    const {
      accidental: originalAccidental,
      explicitAccidental,
      sequenceSpelling,
    } = this;
    let transposedKey = this.set({ contextualSpelling: false, sequenceSpelling: false });
    const func = (delta < 0) ? 'transposeDown' : 'transposeUp';

    for (let i = 0, count = Math.abs(delta); i < count; i += 1) {
      transposedKey = transposedKey[func]();
    }

    return transposedKey.preferAccidental(originalAccidental).set({
      contextualSpelling: sequenceSpelling,
      explicitAccidental,
      sequenceSpelling,
      transposedFromOriginal: true,
    });
  }

  changeGrade(delta) {
    if (this.referenceKeyGrade) {
      return this.set({ referenceKeyGrade: Key.shiftGrade(this.referenceKeyGrade + delta) });
    }

    this.ensureGrade();

    return this.set({ grade: Key.shiftGrade(this.grade + delta) });
  }

  transposeUp(): Key {
    const normalizedKey = this.normalize();
    let key: Key = normalizedKey.changeGrade(+1);

    if (this.accidental || !key.canBeSharp()) {
      key = key.preferAccidental(null);
    } else if (key.canBeSharp()) {
      key = key.preferAccidental(SHARP);
    }

    key = key.set({ preferredAccidental: SHARP }).normalize();
    return key;
  }

  transposeDown(): Key {
    const normalizedKey = this.normalize();
    let key: Key = normalizedKey.changeGrade(-1);

    if (this.accidental || !key.canBeFlat()) {
      key = key.preferAccidental(null);
    } else if (key.canBeFlat()) {
      key = key.preferAccidental(FLAT);
    }

    return key.set({ preferredAccidental: FLAT });
  }

  canBeFlat() {
    const list = this.number !== null ? NO_FLAT_NUMBERS : NO_FLAT_GRADES;
    const value = this.number ?? this.effectiveGrade;
    return !list.includes(value);
  }

  canBeSharp() {
    const list = this.number !== null ? NO_SHARP_NUMBERS : NO_SHARP_GRADES;
    const value = this.number ?? this.effectiveGrade;
    return !list.includes(value);
  }

  setGrade(newGrade: number): Key { return this.set({ grade: Key.shiftGrade(newGrade) }); }

  static shiftGrade(grade: number): number {
    return grade < 0 ? this.shiftGrade(grade + 12) : grade % 12;
  }

  useAccidental(newAccidental: Accidental | null): Key {
    return this.setAccidental(newAccidental, true);
  }

  preferAccidental(newAccidental: Accidental | null): Key {
    if (this.contextualSpelling) return this.clone();
    return this.setAccidental(newAccidental, false);
  }

  private setAccidental(newAccidental: Accidental | null, explicit: boolean): Key {
    this.ensureGrade();
    return this.set({
      accidental: newAccidental,
      contextualSpelling: explicit ? false : this.contextualSpelling,
      explicitAccidental: newAccidental !== null && (explicit || this.explicitAccidental),
      sequenceSpelling: explicit ? false : this.sequenceSpelling,
    });
  }

  /** @deprecated Use useAccidental instead */
  useModifier(newAccidental: Accidental | null): Key {
    deprecate('useModifier is deprecated, use useAccidental instead');
    return this.useAccidental(newAccidental);
  }

  normalize(): Key {
    if (this.contextualSpelling) return this.clone();
    this.ensureGrade();

    if (this.accidental === SHARP && !this.canBeSharp()) {
      return this.set({ accidental: null });
    }

    if (this.accidental === FLAT && !this.canBeFlat()) {
      return this.set({ accidental: null });
    }

    return this.clone();
  }

  normalizeEnharmonics(key: Key | string | null): Key {
    if (!key || this.explicitAccidental || this.contextualSpelling) return this.clone();
    if (!(this.isChordSymbol() || this.isChordSolfege())) return this.clone();

    const context = Key.wrapOrFail(key);
    const contextName = context.enharmonicContextName;
    const spelling = contextName ? ENHARMONIC_MAPPING[contextName]?.[this.effectiveGrade] : null;
    if (!spelling) return this.clone();

    return Key.parseOrFail(spelling).set({
      contextualSpelling: true,
      minor: this.minor,
      preferredNotation: this.preferredNotation,
      type: this.type,
    });
  }

  private get enharmonicContextName(): string | null {
    if (!(this.isChordSymbol() || this.isChordSolfege())) return null;

    return this.set({ type: SYMBOL, preferredNotation: null }).toString({ showMinor: true });
  }

  private set(attributes: KeyProperties, overwrite = true): Key {
    return new Key({
      ...(overwrite ? {} : attributes),
      grade: this.grade,
      number: this.number,
      type: this.type,
      accidental: this.accidental,
      minor: this.minor,
      referenceKeyGrade: this.referenceKeyGrade,
      originalKeyString: this.originalKeyString,
      preferredAccidental: this.preferredAccidental,
      explicitAccidental: this.explicitAccidental,
      contextualSpelling: this.contextualSpelling,
      sequenceSpelling: this.sequenceSpelling,
      transposedFromOriginal: this.transposedFromOriginal,
      preferredNotation: this.preferredNotation,
      ...(overwrite ? attributes : {}),
    });
  }
}

brandPrototype(Key.prototype, KEY_BRAND);

export default Key;
