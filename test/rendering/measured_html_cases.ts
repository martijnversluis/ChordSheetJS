import fs from 'fs';
import path from 'path';

import ChordProParser from '../../src/parser/chord_pro_parser';
import ChordsOverWordsParser from '../../src/parser/chords_over_words_parser';
import Song from '../../src/chord_sheet/song';
import UltimateGuitarParser from '../../src/parser/ultimate_guitar_parser';
import { chordProSheetSolfege, chordProSheetSymbol } from '../fixtures/chord_pro_sheet';

/**
 * Songs and configurations for comparing the HTML of `MeasuredHtmlFormatter.format()` across versions.
 */

const fixture = (name: string) => fs.readFileSync(path.join(__dirname, '..', 'fixtures', name), 'utf8');

const kingdom = fixture('kingdom_chordpro.txt');

const longSong = [
  '{title: A Long Song}',
  '{artist: Test Artist}',
  '{tempo: 72}',
  '{time: 6/8}',
  '{capo: 2}',
  kingdom,
  '{column_break}',
  kingdom.replace('{key: F}', ''),
  '{comment: Bridge}',
  'Some lyrics [C]with a [G/B]lot of [Am7]chords [F]to fill [C]the line and more and more and more',
  kingdom.replace('{key: F}', ''),
].join('\n');

export const measuredHtmlSongs: Record<string, () => Song> = {
  kingdomChordPro: () => new ChordProParser().parse(kingdom),
  kingdomChordsOverWords: () => new ChordsOverWordsParser().parse(fixture('kingdom_chords_over_words.txt')),
  ultimateGuitar: () => new UltimateGuitarParser().parse(fixture('ultimate_guitar_chordsheet.txt')),
  chordProSymbol: () => new ChordProParser().parse(chordProSheetSymbol),
  chordProSolfege: () => new ChordProParser().parse(chordProSheetSolfege),
  longSong: () => new ChordProParser().parse(longSong),
};

const footer = {
  height: 'auto',
  content: [
    {
      type: 'text',
      template: 'Page %{page} of %{pages}',
      style: {
        name: 'Arial', style: 'normal', size: 9, color: '#999999',
      },
      position: { x: 'center', y: 4 },
    },
    {
      type: 'line',
      style: { width: 2, color: '#cccccc', dash: [2, 2] },
      position: {
        x: 0, y: 0, width: 'auto', height: 0,
      },
    },
  ],
};

export const measuredHtmlConfigurations: Record<string, Record<string, any>> = {
  singlePage: {
    pageSize: { width: 820, height: 4000 },
  },
  twoColumnsSeveralPages: {
    pageSize: { width: 900, height: 520 },
    layout: {
      footer,
      sections: { global: { columnCount: 2, columnSpacing: 30 } },
    },
  },
  fitColumnsAutoHeader: {
    pageSize: { width: 1200, height: 640 },
    layout: {
      global: { contentWidth: 'fit-columns' },
      header: {
        height: 'auto',
        content: [
          {
            type: 'text',
            template: '%{title} (%{page}/%{pages})',
            style: {
              name: 'Arial', style: 'bold', size: 16, color: '#151515', weight: 700,
            },
            position: { x: 'left', y: 0 },
          },
          {
            type: 'image',
            src: 'https://example.com/logo.png',
            size: { width: 40, height: 20 },
            position: { x: 'right', y: 0 },
          },
        ],
      },
      footer,
      sections: { global: { minColumnWidth: 260, maxColumnWidth: 320 } },
    },
  },
  styled: {
    pageSize: { width: 700, height: 900 },
    cssClassPrefix: 'cs-',
    additionalCss: '.cs-chord { color: red; }',
    cssClasses: {
      chord: 'my-chord', lyrics: 'my-lyrics', comment: 'my-comment', header: 'my-header',
    },
    useUnicodeModifiers: true,
    chordRendering: {
      quality: { fontSizeRatio: 0.8 },
      extensions: { fontSizeRatio: 0.7, baselineShiftRatio: 0.3 },
    },
    fonts: {
      text: {
        name: 'Open Sans', style: 'normal', size: 12, color: '#111111', letterSpacing: '0.5px', lineHeight: 1.4,
      },
      sectionLabel: {
        name: 'Arial', style: 'bold', size: 11, color: '#a1312d', textTransform: 'uppercase',
      },
    },
    layout: {
      sections: { global: { columnCount: 2 } },
    },
  },
  lyricsOnly: {
    pageSize: { width: 600, height: 700 },
    layout: {
      sections: { base: { display: { lyricsOnly: true } } },
    },
  },
  mappedCondensed: {
    pageSize: { width: 820, height: 900 },
    renderOrder: 'mapped',
    repeatPresentation: 'condensed',
  },
};
