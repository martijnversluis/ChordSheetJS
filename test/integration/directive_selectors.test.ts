import { heredoc } from '../util/utilities';

import {
  ChordProFormatter, ChordProParser, ChordSheetSerializer, Song, Tag, TextFormatter,
} from '../../src';

const parse = (chordSheet: string) => new ChordProParser().parse(chordSheet);
const formatChordPro = (song: Song) => new ChordProFormatter().format(song);

describe('directive selectors', () => {
  describe('ChordProFormatter', () => {
    it.each([
      ['a metadata directive', '{title-guitar: Guitar song}'],
      ['a negated metadata directive', '{title-guitar!: Song}'],
      ['a custom metadata directive', '{x_source-guitar: Book}'],
      ['a meta directive', '{meta-guitar: source Book}'],
      ['a negated meta directive', '{meta-guitar!: source Book}'],
      ['a comment', '[C]a\n{comment-guitar: Capo on}'],
      ['a directive with a short name', '[C]a\n{c-guitar!: Capo on}'],
      ['a key change', '{key: C}\n[C]a\n{key-piano: Eb}\n[F]b'],
      ['a chord definition', '{define-ukulele: C base-fret 1 frets 0 0 0 3}'],
      ['a section', '{start_of_verse-guitar: Verse}\n[C]a\n{end_of_verse-guitar}'],
      ['a negated section with a label', '{start_of_verse-guitar!: label="Verse"}\n[C]a\n{end_of_verse}'],
      ['a section without a value', '{start_of_chorus-guitar}\n[C]a\n{end_of_chorus}'],
      ['a literal section', '{start_of_tab-guitar: Riff}\ne|--0--|\n{end_of_tab}'],
    ])('preserves the selector of %s', (_description, chordSheet) => {
      expect(formatChordPro(parse(chordSheet))).toEqual(chordSheet);
    });

    it('preserves the selector when normalizing directive names', () => {
      const song = parse('[C]a\n{comment-guitar!: Capo on}');
      const short = new ChordProFormatter({ directiveNameNormalization: 'prefer-short' }).format(song);
      const long = new ChordProFormatter({ directiveNameNormalization: 'prefer-long' }).format(parse(short));

      expect(short).toEqual('[C]a\n{c-guitar!: Capo on}');
      expect(long).toEqual('[C]a\n{comment-guitar!: Capo on}');
    });
  });

  describe('Tag', () => {
    const tag = () => new Tag('comment', 'Capo on', null, {}, 'guitar', true);

    it.each([
      ['clone', (original: Tag) => original.clone()],
      ['set', (original: Tag) => original.set({ value: 'Capo off' })],
      ['setAttribute', (original: Tag) => original.setAttribute('label', 'Capo')],
    ])('preserves the selector with #%s', (_method, change) => {
      expect(change(tag())).toMatchObject({ selector: 'guitar', isNegated: true });
    });
  });

  describe('Song', () => {
    const chordSheet = heredoc`
      {title: Song}
      {start_of_verse-guitar: Guitar verse}
      [C]one
      {end_of_verse}

      {start_of_verse-guitar!: Other verse}
      [C]two
      {end_of_verse}`;

    it.each(['guitar', 'piano'])('renders the same sections for %s after cloning', (type) => {
      const formatter = new TextFormatter({ instrument: { type } });

      expect(formatter.format(parse(chordSheet).clone())).toEqual(formatter.format(parse(chordSheet)));
    });

    it('preserves selectors when cloning', () => {
      expect(formatChordPro(parse(chordSheet).clone())).toEqual(chordSheet);
    });

    it('preserves the selector of a key directive when transposing', () => {
      const song = parse('{key: C}\n[C]a\n{key-piano: Eb}\n[F]b').transpose(2);

      expect(formatChordPro(song)).toEqual('{key: D}\n[D]a\n{key-piano: F}\n[G]b');
    });

    it('keeps ignoring a conditional key after transposing', () => {
      const song = parse('{chord_style: number}\n{key: C}\n[C]a\n{key-piano: Eb}\n[F]b');

      expect(new TextFormatter().format(song.transpose(2))).toEqual('1\na\n4\nb');
    });
  });

  describe('ChordSheetSerializer', () => {
    it.each(['{comment-guitar: Capo on}', '{comment-guitar!: Capo on}'])('round-trips %s', (chordSheet) => {
      const serialized = JSON.parse(JSON.stringify(new ChordSheetSerializer().serialize(parse(chordSheet))));

      expect(formatChordPro(new ChordSheetSerializer().deserialize(serialized))).toEqual(chordSheet);
    });

    it('does not add selector properties to unconditional directives', () => {
      const { lines } = new ChordSheetSerializer().serialize(parse('{comment: Capo on}'));

      expect(lines[0].items[0]).toEqual({
        type: 'tag', name: 'comment', value: 'Capo on', attributes: {},
      });
    });
  });
});
