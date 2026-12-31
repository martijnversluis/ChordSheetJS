import {
  ChordProFormatter, ChordProParser, Key, Song, TextFormatter,
} from '../../src';

const parse = (chordSheet: string) => new ChordProParser().parse(chordSheet);
const formatChordPro = (song: Song) => new ChordProFormatter().format(song);

describe('conditional metadata directives', () => {
  describe('Song#key', () => {
    it.each([
      ['{key-piano: Eb}\n{key: C}\n[C]a', 'C'],
      ['{key: C}\n{key-piano: Eb}\n[C]a', 'C'],
      ['{key-piano: Eb}\n[Eb]a', 'Eb'],
    ])('prefers the unconditional key in %j', (chordSheet, key) => {
      expect(parse(chordSheet).key).toEqual(key);
    });

    it('keeps the conditional values in the metadata', () => {
      expect(parse('{key-piano: Eb}\n{key: C}').metadata.get('key')).toEqual(['C', 'Eb']);
    });

    it('is the source for the render key', () => {
      const song = parse('{key-piano: Eb}\n{key: C}\n[C]a');

      expect(new TextFormatter({ key: Key.parse('D') }).format(song)).toEqual('D\na');
    });
  });

  describe('with meta expressions', () => {
    it.each([
      ['{x_k: Eb}\n{key-piano: F}\n{key: %{x_k}}\n[Eb]a'],
      ['{x_k: Eb}\n{key: %{x_k}}\n{key-piano: F}\n[Eb]a'],
    ])('evaluates the unconditional key in %j', (chordSheet) => {
      const song = parse(chordSheet);

      expect(song.key).toEqual('Eb');
      expect(new TextFormatter({ key: Key.parse('D') }).format(song)).toEqual('D\na');
      expect(song.setCapo(2).metadata.get('_key')).toEqual('F');
    });

    it('evaluates the unconditional capo', () => {
      const song = parse('{x_c: 2}\n{capo-guitar: 5}\n{capo: %{x_c}}\n{key: C}\n[C]a').decapo();

      expect(formatChordPro(song)).toEqual('{x_c: 2}\n{key: D}\n[D]a');
    });
  });

  it('keeps the metadata order of other conditional directives', () => {
    expect(parse('{title-guitar: G}\n{title: T}').metadata.get('title')).toEqual(['G', 'T']);
  });

  it('keeps the key context of a cloned song when the key refers to a later directive', () => {
    const song = parse('{chord_style: number}\n{key: %{k}}\n{meta: k Eb}\n[Ab]a').clone();

    expect(new TextFormatter().format(song)).toEqual('4\na');
  });

  describe('Song#changeKey', () => {
    it.each([
      ['{key-piano: Eb}\n{key: C}\n[C]a', '{key-piano: F}\n{key: D}\n[D]a'],
      ['{key: C}\n{key-piano: Eb}\n[C]a', '{key: D}\n{key-piano: F}\n[D]a'],
      ['{key-piano: Eb}\n[Eb]a', '{key-piano: D}\n[D]a'],
    ])('transposes %j by the distance from the song key', (chordSheet, expected) => {
      expect(formatChordPro(parse(chordSheet).changeKey('D'))).toEqual(expected);
    });
  });

  describe('Song#transpose', () => {
    it('does not spell chords in a conditional key', () => {
      const song = parse('{key: C}\n[C]a\n{key-piano: E}\n[F]b').transpose(1);

      expect(formatChordPro(song)).toEqual('{key: C#}\n[C#]a\n{key-piano: F}\n[F#]b');
    });

    it('does not spell chords in grids in a conditional key', () => {
      const song = parse('{key: C}\n{key-piano: E}\n{start_of_grid}\n| F . |\n{end_of_grid}').transpose(1);

      expect(formatChordPro(song)).toContain('| F# . |');
    });

    it('spells chords in the conditional key when there is no other key', () => {
      const song = parse('{key-piano: E}\n[A]a').transpose(1);

      expect(formatChordPro(song)).toEqual('{key-piano: F}\n[Bb]a');
    });
  });

  describe('Song#decapo', () => {
    it('uses the unconditional capo and removes all capos', () => {
      const song = parse('{capo-guitar: 5}\n{capo: 2}\n{key: C}\n[C]a').decapo();

      expect(formatChordPro(song)).toEqual('{key: D}\n[D]a');
    });
  });

  describe('Song#changeMetadata', () => {
    it.each([
      ['before', '{title-guitar: G}\n{title: T}\n[C]a', '{title: New}\n{title-guitar: G}\n[C]a'],
      ['after', '{title: T}\n{title-guitar!: G}\n[C]a', '{title: New}\n{title-guitar!: G}\n[C]a'],
    ])('leaves a conditional directive %s the changed one alone', (_position, chordSheet, expected) => {
      expect(formatChordPro(parse(chordSheet).changeMetadata('title', 'New'))).toEqual(expected);
    });

    it.each([
      ['{title-guitar: G}\n{title: T}\n[C]a'],
      ['{title: T}\n{title-guitar: G}\n[C]a'],
      ['{title-guitar: G}\n[C]a'],
      ['{meta-guitar: title G}\n{subtitle: S}{title: T}\n[C]a'],
    ])('sets a title that is kept by later changes to %j', (chordSheet) => {
      const song = parse(chordSheet).changeMetadata('title', 'New');

      expect(song.title).toEqual('New');
      expect(song.transpose(1).title).toEqual('New');
      expect(parse(formatChordPro(song)).title).toEqual('New');
    });

    it('sets multiple values before a conditional directive', () => {
      const song = parse('{artist-guitar: G}\n{artist: A}\n[C]a').changeMetadata('artist', ['X', 'Y']);

      expect(formatChordPro(song)).toEqual('{artist: X}\n{artist: Y}\n{artist-guitar: G}\n[C]a');
    });

    it.each(['verse', 'verse-piano'])('does not split a %s that contains a conditional directive', (section) => {
      const song = parse(`{start_of_${section}}\n[C]a\n{title-guitar: G}\n[F]b\n{end_of_verse}`);

      expect(song.changeMetadata('title', 'New').bodyParagraphs).toHaveLength(song.bodyParagraphs.length);
    });

    it('sets a chord style that is kept by later changes', () => {
      const song = parse('{key: C}\n{chord_style-guitar: number}\n[C]a').changeMetadata('chord_style', 'solfege');

      expect(new TextFormatter().format(song.clone())).toEqual('Do\na');
    });

    it('replaces only the unconditional directives with multiple values', () => {
      const song = parse('{artist: A}\n{artist-guitar: G}\n{artist: B}\n[C]a').changeMetadata('artist', ['X', 'Y']);

      expect(formatChordPro(song)).toEqual('{artist: X}\n{artist: Y}\n{artist-guitar: G}\n[C]a');
    });

    it('removes conditional directives when passing null', () => {
      const song = parse('{title-guitar: G}\n{title: T}\n[C]a').changeMetadata('title', null);

      expect(formatChordPro(song)).toEqual('[C]a');
    });
  });

  describe('Song#setCapo', () => {
    it('inserts a directive when there are only conditional ones', () => {
      const song = parse('{capo-guitar: 2}\n{capo-ukulele: 3}\n[C]a').setCapo(4);

      expect(formatChordPro(song)).toEqual('{capo-guitar: 2}\n{capo-ukulele: 3}\n{capo: 4}\n\n[C]a');
      expect(song.capo).toEqual('4');
    });

    it('sets the capo that is used by later changes', () => {
      const song = parse('{capo-guitar: 2}\n{key: C}\n[C]a').setCapo(4).transpose(1);

      expect(formatChordPro(song.decapo())).toContain('[F]a');
    });
  });

  describe('Song#setKey', () => {
    it('leaves conditional key changes alone', () => {
      const song = parse('{key: C}\n[C]a\n{key-piano: E}\n[F]b').setKey('D');

      expect(formatChordPro(song)).toEqual('{key: D}\n[C]a\n{key-piano: E}\n[F]b');
    });

    it('uses an inserted key for rendering', () => {
      const song = parse('{chord_style: number}\n{key-piano: Eb}\n[D]a').setKey('D');

      expect(song.key).toEqual('D');
      expect(new TextFormatter().format(song).trim()).toEqual('1\na');
    });
  });
});
