import '../util/matchers';

import ChordSheetSerializer from '../../src/chord_sheet_serializer';

import { ContentType } from '../../src/serialized_types';
import { GRID } from '../../src/constants';
import { stripHTML } from '../../src/template_helpers';
import { exampleSongSolfege, exampleSongSymbol } from '../fixtures/song';

import {
  ABC, ChordProParser, HtmlDivFormatter, LILYPOND, SVG, TAB, TEXTBLOCK,
} from '../../src';

import {
  chordLyricsPair, createSongFromAst, heredoc, html, section, tag,
} from '../util/utilities';

describe('HtmlDivFormatter', () => {
  it('formats a symbol song to a html chord sheet correctly', () => {
    const expectedChordSheet = stripHTML(`
      <h1 class="title">Let it be</h1>
      <h2 class="subtitle">ChordSheetJS example version</h2>
      <div class="chord-sheet">
        <div class="paragraph">
          <div class="row">
            <div class="column">
              <div class="chord"></div>
              <div class="lyrics">Written by: </div>
            </div>
            <div class="column">
              <div class="chord"></div>
              <div class="lyrics">John Lennon,Paul McCartney</div>
            </div>
          </div>
        </div>
        <div class="paragraph verse">
          <div class="row">
            <h3 class="label">Verse 1</h3>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord"></div>
              <div class="lyrics">Let it </div>
            </div>
            <div class="column">
              <div class="chord">Am</div>
              <div class="lyrics">be, </div>
            </div>
            <div class="column">
              <div class="chord"></div>
              <div class="lyrics">let it </div>
            </div>
            <div class="column">
              <div class="chord">C/G</div>
              <div class="lyrics">be, let it </div>
            </div>
            <div class="column">
              <div class="chord">F</div>
              <div class="lyrics">be, let it </div>
            </div>
            <div class="column">
              <div class="chord">C</div>
              <div class="lyrics">be</div>
            </div>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord">D</div>
              <div class="lyrics">Whisper </div>
            </div>
            <div class="column">
              <div class="annotation">strong</div>
              <div class="lyrics">words of </div>
            </div>
            <div class="column">
              <div class="chord">G</div>
              <div class="lyrics">wis</div>
            </div>
            <div class="column">
              <div class="chord">A</div>
              <div class="lyrics">dom, let it </div>
            </div>
            <div class="column">
              <div class="chord">G</div>
              <div class="lyrics">be </div>
            </div>
            <div class="column">
              <div class="chord">D/F#</div>
              <div class="lyrics"> </div>
            </div>
            <div class="column">
              <div class="chord">Em</div>
              <div class="lyrics"> </div>
            </div>
            <div class="column">
              <div class="chord">D</div>
              <div class="lyrics"></div>
            </div>
          </div>
        </div>

        <div class="paragraph chorus">
          <div class="row">
            <div class="comment">Breakdown</div>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord">Em</div>
              <div class="lyrics">Whisper words of </div>
            </div>
            <div class="column">
              <div class="chord">F</div>
              <div class="lyrics">wisdom, let it </div>
            </div>
            <div class="column">
              <div class="chord">C</div>
              <div class="lyrics">be </div>
            </div>
            <div class="column">
              <div class="chord">G</div>
              <div class="lyrics"></div>
            </div>
          </div>
        </div>

        <div class="paragraph chorus">
          <div class="row">
            <h3 class="label">Chorus 2</h3>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord">G</div>
              <div class="lyrics">Whisper words of </div>
            </div>
            <div class="column">
              <div class="chord">F</div>
              <div class="lyrics">wisdom, let it </div>
            </div>
            <div class="column">
              <div class="chord">C</div>
              <div class="lyrics">be </div>
            </div>
            <div class="column">
              <div class="chord">G</div>
              <div class="lyrics"></div>
            </div>
          </div>
        </div>

        <div class="paragraph solo">
          <div class="row">
            <h3 class="label">Solo 1</h3>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord">G</div>
              <div class="lyrics">Solo line 1</div>
            </div>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord">C</div>
              <div class="lyrics">Solo line 2</div>
            </div>
          </div>
        </div>

        <div class="paragraph tab">
          <div class="row">
            <h3 class="label">Tab 1</h3>
          </div>
          <div class="row">
            <div class="literal">
              Tab line 1<br>
              Tab line 2
            </div>
          </div>
        </div>

        <div class="paragraph abc">
          <div class="row">
            <h3 class="label">ABC 1</h3>
          </div>
          <div class="row">
            <div class="literal">
              ABC line 1<br>
              ABC line 2
            </div>
          </div>
        </div>

        <div class="paragraph ly">
          <div class="row">
            <h3 class="label">LY 1</h3>
          </div>
          <div class="row">
            <div class="literal">
              LY line 1<br>
              LY line 2
            </div>
          </div>
        </div>

        <div class="paragraph bridge">
          <div class="row">
            <h3 class="label">Bridge 1</h3>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord"></div>
              <div class="lyrics">Bridge line</div>
            </div>
          </div>
        </div>

        <div class="paragraph grid">
          <div class="row">
            <h3 class="label">Grid 1</h3>
          </div>
          <div class="row">
            <div class="literal">
              Grid line 1<br>
              Grid line 2
            </div>
          </div>
        </div>

        <div class="paragraph textblock">
          <div class="row">
            <h3 class="label">Disclaimer</h3>
          </div>
          <div class="row">
            <div class="literal">
              Textblock line 1<br>
              Textblock line 2
            </div>
          </div>
        </div>
      </div>
    `);

    expect(new HtmlDivFormatter().format(exampleSongSymbol)).toEqual(expectedChordSheet);
  });

  it('formats a solfege song to a html chord sheet correctly', () => {
    const expectedChordSheet = stripHTML(`
      <h1 class="title">Let it be</h1>
      <h2 class="subtitle">ChordSheetJS example version</h2>
      <div class="chord-sheet">
        <div class="paragraph">
          <div class="row">
            <div class="column">
              <div class="chord"></div>
              <div class="lyrics">Written by: </div>
            </div>
            <div class="column">
              <div class="chord"></div>
              <div class="lyrics">John Lennon,Paul McCartney</div>
            </div>
          </div>
        </div>
        <div class="paragraph verse">
          <div class="row">
            <h3 class="label">Verse 1</h3>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord"></div>
              <div class="lyrics">Let it </div>
            </div>
            <div class="column">
              <div class="chord">Lam</div>
              <div class="lyrics">be, let it </div>
            </div>
            <div class="column">
              <div class="chord">Do/Sol</div>
              <div class="lyrics">be, let it </div>
            </div>
            <div class="column">
              <div class="chord">Fa</div>
              <div class="lyrics">be, let it </div>
            </div>
            <div class="column">
              <div class="chord">Do</div>
              <div class="lyrics">be</div>
            </div>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord">Re</div>
              <div class="lyrics">Whisper </div>
            </div>
            <div class="column">
              <div class="annotation">strong</div>
              <div class="lyrics">words of </div>
            </div>
            <div class="column">
              <div class="chord">Sol</div>
              <div class="lyrics">wis</div>
            </div>
            <div class="column">
              <div class="chord">La</div>
              <div class="lyrics">dom, let it </div>
            </div>
            <div class="column">
              <div class="chord">Sol</div>
              <div class="lyrics">be </div>
            </div>
            <div class="column">
              <div class="chord">Re/Fa#</div>
              <div class="lyrics"> </div>
            </div>
            <div class="column">
              <div class="chord">Mim</div>
              <div class="lyrics"> </div>
            </div>
            <div class="column">
              <div class="chord">Re</div>
              <div class="lyrics"></div>
            </div>
          </div>
        </div>

        <div class="paragraph chorus">
          <div class="row">
            <div class="comment">Breakdown</div>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord">Mim</div>
              <div class="lyrics">Whisper words of </div>
            </div>
            <div class="column">
              <div class="chord">Fa</div>
              <div class="lyrics">wisdom, let it </div>
            </div>
            <div class="column">
              <div class="chord">Do</div>
              <div class="lyrics">be </div>
            </div>
            <div class="column">
              <div class="chord">Sol</div>
              <div class="lyrics"></div>
            </div>
          </div>
        </div>

        <div class="paragraph chorus">
          <div class="row">
            <h3 class="label">Chorus 2</h3>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord">Mim</div>
              <div class="lyrics">Whisper words of </div>
            </div>
            <div class="column">
              <div class="chord">Fa</div>
              <div class="lyrics">wisdom, let it </div>
            </div>
            <div class="column">
              <div class="chord">Do</div>
              <div class="lyrics">be </div>
            </div>
            <div class="column">
              <div class="chord">Sol</div>
              <div class="lyrics"></div>
            </div>
          </div>
        </div>

        <div class="paragraph solo">
          <div class="row">
            <h3 class="label">Solo 1</h3>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord">Sol</div>
              <div class="lyrics">Solo line 1</div>
            </div>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord">Do</div>
              <div class="lyrics">Solo line 2</div>
            </div>
          </div>
        </div>

        <div class="paragraph tab">
          <div class="row">
            <h3 class="label">Tab 1</h3>
          </div>
          <div class="row">
            <div class="literal">
              Tab line 1<br>
              Tab line 2
            </div>
          </div>
        </div>

        <div class="paragraph abc">
          <div class="row">
            <h3 class="label">ABC 1</h3>
          </div>
          <div class="row">
            <div class="literal">
              ABC line 1<br>
              ABC line 2
            </div>
          </div>
        </div>

        <div class="paragraph ly">
          <div class="row">
            <h3 class="label">LY 1</h3>
          </div>
          <div class="row">
            <div class="literal">
              LY line 1<br>
              LY line 2
            </div>
          </div>
        </div>

        <div class="paragraph bridge">
          <div class="row">
            <h3 class="label">Bridge 1</h3>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord"></div>
              <div class="lyrics">Bridge line</div>
            </div>
          </div>
        </div>

        <div class="paragraph grid">
          <div class="row">
            <h3 class="label">Grid 1</h3>
          </div>
          <div class="row">
            <div class="literal">
              Grid line 1<br>
              Grid line 2
            </div>
          </div>
        </div>

        <div class="paragraph textblock">
          <div class="row">
            <h3 class="label">Disclaimer</h3>
          </div>
          <div class="row">
            <div class="literal">
              Textblock line 1<br>
              Textblock line 2
            </div>
          </div>
        </div>
      </div>
    `);

    expect(new HtmlDivFormatter().format(exampleSongSolfege)).toEqual(expectedChordSheet);
  });

  it('applies custom css classes', () => {
    const expectedChordSheet = stripHTML(`
      <h1 class="TITLE">Let it be</h1>
      <h2 class="SUBTITLE">ChordSheetJS example version</h2>
      <div class="CHORD-SHEET">
        <div class="PARAGRAPH">
          <div class="ROW">
            <div class="COLUMN">
              <div class="CHORD"></div>
              <div class="LYRICS">Written by: </div>
            </div>
            <div class="COLUMN">
              <div class="CHORD"></div>
              <div class="LYRICS">John Lennon,Paul McCartney</div>
            </div>
          </div>
        </div>
        <div class="PARAGRAPH verse">
          <div class="ROW">
            <h3 class="LABEL">Verse 1</h3>
          </div>
          <div class="ROW">
            <div class="COLUMN">
              <div class="CHORD"></div>
              <div class="LYRICS">Let it </div>
            </div>
            <div class="COLUMN">
              <div class="CHORD">Am</div>
              <div class="LYRICS">be, </div>
            </div>
            <div class="COLUMN">
              <div class="CHORD"></div>
              <div class="LYRICS">let it </div>
            </div>
            <div class="COLUMN">
              <div class="CHORD">C/G</div>
              <div class="LYRICS">be, let it </div>
            </div>
            <div class="COLUMN">
              <div class="CHORD">F</div>
              <div class="LYRICS">be, let it </div>
            </div>
            <div class="COLUMN">
              <div class="CHORD">C</div>
              <div class="LYRICS">be</div>
            </div>
          </div>
          <div class="ROW">
            <div class="COLUMN">
              <div class="CHORD">D</div>
              <div class="LYRICS">Whisper </div>
            </div>
            <div class="COLUMN">
              <div class="ANNOTATION">strong</div>
              <div class="LYRICS">words of </div>
            </div>
            <div class="COLUMN">
              <div class="CHORD">G</div>
              <div class="LYRICS">wis</div>
            </div>
            <div class="COLUMN">
              <div class="CHORD">A</div>
              <div class="LYRICS">dom, let it </div>
            </div>
            <div class="COLUMN">
              <div class="CHORD">G</div>
              <div class="LYRICS">be </div>
            </div>
            <div class="COLUMN">
              <div class="CHORD">D/F#</div>
              <div class="LYRICS"> </div>
            </div>
            <div class="COLUMN">
              <div class="CHORD">Em</div>
              <div class="LYRICS"> </div>
            </div>
            <div class="COLUMN">
              <div class="CHORD">D</div>
              <div class="LYRICS"></div>
            </div>
          </div>
        </div>

        <div class="PARAGRAPH chorus">
          <div class="ROW">
            <div class="COMMENT">Breakdown</div>
          </div>
          <div class="ROW">
            <div class="COLUMN">
              <div class="CHORD">Em</div>
              <div class="LYRICS">Whisper words of </div>
            </div>
            <div class="COLUMN">
              <div class="CHORD">F</div>
              <div class="LYRICS">wisdom, let it </div>
            </div>
            <div class="COLUMN">
              <div class="CHORD">C</div>
              <div class="LYRICS">be </div>
            </div>
            <div class="COLUMN">
              <div class="CHORD">G</div>
              <div class="LYRICS"></div>
            </div>
          </div>
        </div>

        <div class="PARAGRAPH chorus">
          <div class="ROW">
            <h3 class="LABEL">Chorus 2</h3>
          </div>
          <div class="ROW">
            <div class="COLUMN">
              <div class="CHORD">G</div>
              <div class="LYRICS">Whisper words of </div>
            </div>
            <div class="COLUMN">
              <div class="CHORD">F</div>
              <div class="LYRICS">wisdom, let it </div>
            </div>
            <div class="COLUMN">
              <div class="CHORD">C</div>
              <div class="LYRICS">be </div>
            </div>
            <div class="COLUMN">
              <div class="CHORD">G</div>
              <div class="LYRICS"></div>
            </div>
          </div>
        </div>

        <div class="PARAGRAPH solo">
          <div class="ROW">
            <h3 class="LABEL">Solo 1</h3>
          </div>
          <div class="ROW">
            <div class="COLUMN">
              <div class="CHORD">G</div>
              <div class="LYRICS">Solo line 1</div>
            </div>
          </div>
          <div class="ROW">
            <div class="COLUMN">
              <div class="CHORD">C</div>
              <div class="LYRICS">Solo line 2</div>
            </div>
          </div>
        </div>

        <div class="PARAGRAPH tab">
          <div class="ROW">
            <h3 class="LABEL">Tab 1</h3>
          </div>
          <div class="ROW">
            <div class="LITERAL">
              Tab line 1<br>
              Tab line 2
            </div>
          </div>
        </div>

        <div class="PARAGRAPH abc">
          <div class="ROW">
            <h3 class="LABEL">ABC 1</h3>
          </div>
          <div class="ROW">
            <div class="LITERAL">
              ABC line 1<br>
              ABC line 2
            </div>
          </div>
        </div>

        <div class="PARAGRAPH ly">
          <div class="ROW">
            <h3 class="LABEL">LY 1</h3>
          </div>
          <div class="ROW">
            <div class="LITERAL">
              LY line 1<br>
              LY line 2
            </div>
          </div>
        </div>

        <div class="PARAGRAPH bridge">
          <div class="ROW">
            <h3 class="LABEL">Bridge 1</h3>
          </div>
          <div class="ROW">
            <div class="COLUMN">
              <div class="CHORD"></div>
              <div class="LYRICS">Bridge line</div>
            </div>
          </div>
        </div>

        <div class="PARAGRAPH grid">
          <div class="ROW">
            <h3 class="LABEL">Grid 1</h3>
          </div>
          <div class="ROW">
            <div class="LITERAL">
              Grid line 1<br>
              Grid line 2
            </div>
          </div>
        </div>

        <div class="PARAGRAPH textblock">
          <div class="ROW">
            <h3 class="LABEL">Disclaimer</h3>
          </div>
          <div class="ROW">
            <div class="LITERAL">
              Textblock line 1<br>
              Textblock line 2
            </div>
          </div>
        </div>
      </div>
    `);

    const formatter = new HtmlDivFormatter({
      cssClasses: {
        annotation: 'ANNOTATION',
        chord: 'CHORD',
        chordSheet: 'CHORD-SHEET',
        column: 'COLUMN',
        comment: 'COMMENT',
        emptyLine: 'EMPTY-LINE',
        image: 'IMAGE',
        label: 'LABEL',
        labelWrapper: 'LABEL-WRAPPER',
        line: 'LINE',
        literal: 'LITERAL',
        literalContents: 'CONTENTS',
        lyrics: 'LYRICS',
        paragraph: 'PARAGRAPH',
        row: 'ROW',
        subtitle: 'SUBTITLE',
        title: 'TITLE',
      },
    });

    expect(formatter.format(exampleSongSymbol)).toEqual(expectedChordSheet);
  });

  describe('with option renderBlankLines:false', () => {
    it('does not include HTML for blank lines', () => {
      const songWithBlankLine = createSongFromAst([
        [
          chordLyricsPair('C', 'Whisper words of wisdom'),
        ],

        [],

        [
          chordLyricsPair('Am', 'Whisper words of wisdom'),
        ],
      ]);

      const expectedChordSheet = stripHTML(`
        <div class="chord-sheet">
          <div class="paragraph">
            <div class="row">
              <div class="column">
                <div class="chord">C</div>
                <div class="lyrics">Whisper words of wisdom</div>
              </div>
            </div>
          </div>
          <div class="paragraph">
            <div class="row">
              <div class="column">
                <div class="chord">Am</div>
                <div class="lyrics">Whisper words of wisdom</div>
              </div>
            </div>
          </div>
        </div>
      `);

      const formatter = new HtmlDivFormatter({ renderBlankLines: false });

      expect(formatter.format(songWithBlankLine)).toEqual(expectedChordSheet);
    });
  });

  it('generates a CSS string', () => {
    const expectedCss = heredoc`
      .chord:not(:last-child) {
        padding-right: 10px;
      }

      .paragraph {
        margin-bottom: 1em;
      }

      .row {
        display: flex;
      }

      .chord:after {
        content: '\\200b';
      }

      .lyrics:after {
        content: '\\200b';
      }`;

    const actualCss = new HtmlDivFormatter().cssString();
    expect(actualCss).toEqual(expectedCss);
  });

  it('generates a scoped CSS string with the instance method', () => {
    const expectedCss = heredoc`
      .someScope .chord:not(:last-child) {
        padding-right: 10px;
      }

      .someScope .paragraph {
        margin-bottom: 1em;
      }

      .someScope .row {
        display: flex;
      }

      .someScope .chord:after {
        content: '\\200b';
      }

      .someScope .lyrics:after {
        content: '\\200b';
      }`;

    const actualCss = new HtmlDivFormatter().cssString('.someScope');
    expect(actualCss).toEqual(expectedCss);
  });

  it('generates a CSS object', () => {
    const { cssObject } = new HtmlDivFormatter();
    expect(typeof cssObject).toEqual('object');
  });

  it('applies the correct normalization when a capo is active and decapo is on', () => {
    const songWithCapo = new ChordSheetSerializer().deserialize({
      type: 'chordSheet',
      lines: [
        {
          type: 'line',
          items: [{ type: 'tag', name: 'key', value: 'F' }],
        },
        {
          type: 'line',
          items: [{ type: 'tag', name: 'capo', value: '1' }],
        },
        {
          type: 'line',
          items: [
            { type: 'chordLyricsPair', chords: '', lyrics: 'My ' },
            { type: 'chordLyricsPair', chords: 'Dm7', lyrics: 'heart has always ' },
            { type: 'chordLyricsPair', chords: 'C/E', lyrics: 'longed for something ' },
            { type: 'chordLyricsPair', chords: 'F', lyrics: 'more' },
          ],
        },
      ],
    });

    const expectedChordSheet = stripHTML(`
      <div class="chord-sheet">
        <div class="paragraph">
          <div class="row">
            <div class="column">
              <div class="chord"></div>
              <div class="lyrics">My </div>
            </div>
            <div class="column">
              <div class="chord">D#m7</div>
              <div class="lyrics">heart has always </div>
            </div>
            <div class="column">
              <div class="chord">C#/E#</div>
              <div class="lyrics">longed for something </div>
            </div>
            <div class="column">
              <div class="chord">F#</div>
              <div class="lyrics">more</div>
            </div>
          </div>
        </div>
      </div>
    `);

    expect(new HtmlDivFormatter({ decapo: true }).format(songWithCapo)).toEqual(expectedChordSheet);
  });

  it('does not apply normalization for capo when decapo is off', () => {
    const songWithCapo = new ChordSheetSerializer().deserialize({
      type: 'chordSheet',
      lines: [
        {
          type: 'line',
          items: [{ type: 'tag', name: 'key', value: 'F' }],
        },
        {
          type: 'line',
          items: [{ type: 'tag', name: 'capo', value: '1' }],
        },
        {
          type: 'line',
          items: [
            { type: 'chordLyricsPair', chords: '', lyrics: 'My ' },
            { type: 'chordLyricsPair', chords: 'Dm7', lyrics: 'heart has always ' },
            { type: 'chordLyricsPair', chords: 'C/E', lyrics: 'longed for something ' },
            { type: 'chordLyricsPair', chords: 'F', lyrics: 'more' },
          ],
        },
      ],
    });

    const expectedChordSheet = stripHTML(`
      <div class="chord-sheet">
        <div class="paragraph">
          <div class="row">
            <div class="column">
              <div class="chord"></div>
              <div class="lyrics">My </div>
            </div>
            <div class="column">
              <div class="chord">Dm7</div>
              <div class="lyrics">heart has always </div>
            </div>
            <div class="column">
              <div class="chord">C/E</div>
              <div class="lyrics">longed for something </div>
            </div>
            <div class="column">
              <div class="chord">F</div>
              <div class="lyrics">more</div>
            </div>
          </div>
        </div>
      </div>
    `);

    expect(new HtmlDivFormatter().format(songWithCapo)).toEqual(expectedChordSheet);
  });

  it('can render in a different key (symbol chords)', () => {
    const expectedChordSheet = stripHTML(`
      <h1 class="title">Let it be</h1>
      <h2 class="subtitle">ChordSheetJS example version</h2>
      <div class="chord-sheet">
        <div class="paragraph">
          <div class="row">
            <div class="column">
              <div class="chord"></div>
              <div class="lyrics">Written by: </div>
            </div>
            <div class="column">
              <div class="chord"></div>
              <div class="lyrics">John Lennon,Paul McCartney</div>
            </div>
          </div>
        </div>
        <div class="paragraph verse">
          <div class="row">
            <h3 class="label">Verse 1</h3>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord"></div>
              <div class="lyrics">Let it </div>
            </div>
            <div class="column">
              <div class="chord">Cm</div>
              <div class="lyrics">be, </div>
            </div>
            <div class="column">
              <div class="chord"></div>
              <div class="lyrics">let it </div>
            </div>
            <div class="column">
              <div class="chord">Eb/Bb</div>
              <div class="lyrics">be, let it </div>
            </div>
            <div class="column">
              <div class="chord">Ab</div>
              <div class="lyrics">be, let it </div>
            </div>
            <div class="column">
              <div class="chord">Eb</div>
              <div class="lyrics">be</div>
            </div>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord">F</div>
              <div class="lyrics">Whisper </div>
            </div>
            <div class="column">
              <div class="annotation">strong</div>
              <div class="lyrics">words of </div>
            </div>
            <div class="column">
              <div class="chord">Bb</div>
              <div class="lyrics">wis</div>
            </div>
            <div class="column">
              <div class="chord">C</div>
              <div class="lyrics">dom, let it </div>
            </div>
            <div class="column">
              <div class="chord">Bb</div>
              <div class="lyrics">be </div>
            </div>
            <div class="column">
              <div class="chord">F/A</div>
              <div class="lyrics"> </div>
            </div>
            <div class="column">
              <div class="chord">Gm</div>
              <div class="lyrics"> </div>
            </div>
            <div class="column">
              <div class="chord">F</div>
              <div class="lyrics"></div>
            </div>
          </div>
        </div>

        <div class="paragraph chorus">
          <div class="row">
            <div class="comment">Breakdown</div>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord">Gm</div>
              <div class="lyrics">Whisper words of </div>
            </div>
            <div class="column">
              <div class="chord">Ab</div>
              <div class="lyrics">wisdom, let it </div>
            </div>
            <div class="column">
              <div class="chord">Eb</div>
              <div class="lyrics">be </div>
            </div>
            <div class="column">
              <div class="chord">Bb</div>
              <div class="lyrics"></div>
            </div>
          </div>
        </div>

        <div class="paragraph chorus">
          <div class="row">
            <h3 class="label">Chorus 2</h3>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord">Bb</div>
              <div class="lyrics">Whisper words of </div>
            </div>
            <div class="column">
              <div class="chord">Ab</div>
              <div class="lyrics">wisdom, let it </div>
            </div>
            <div class="column">
              <div class="chord">Eb</div>
              <div class="lyrics">be </div>
            </div>
            <div class="column">
              <div class="chord">Bb</div>
              <div class="lyrics"></div>
            </div>
          </div>
        </div>

        <div class="paragraph solo">
          <div class="row">
            <h3 class="label">Solo 1</h3>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord">Bb</div>
              <div class="lyrics">Solo line 1</div>
            </div>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord">Eb</div>
              <div class="lyrics">Solo line 2</div>
            </div>
          </div>
        </div>

        <div class="paragraph tab">
          <div class="row">
            <h3 class="label">Tab 1</h3>
          </div>
          <div class="row">
            <div class="literal">
              Tab line 1<br>
              Tab line 2
            </div>
          </div>
        </div>

        <div class="paragraph abc">
          <div class="row">
            <h3 class="label">ABC 1</h3>
          </div>
          <div class="row">
            <div class="literal">
              ABC line 1<br>
              ABC line 2
            </div>
          </div>
        </div>

        <div class="paragraph ly">
          <div class="row">
            <h3 class="label">LY 1</h3>
          </div>
          <div class="row">
            <div class="literal">
              LY line 1<br>
              LY line 2
            </div>
          </div>
        </div>

        <div class="paragraph bridge">
          <div class="row">
            <h3 class="label">Bridge 1</h3>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord"></div>
              <div class="lyrics">Bridge line</div>
            </div>
          </div>
        </div>

        <div class="paragraph grid">
          <div class="row">
            <h3 class="label">Grid 1</h3>
          </div>

          <div class="row">
            <div class="literal">
              Grid line 1<br>
              Grid line 2
            </div>
          </div>
        </div>

        <div class="paragraph textblock">
          <div class="row">
            <h3 class="label">Disclaimer</h3>
          </div>
          <div class="row">
            <div class="literal">
              Textblock line 1<br>
              Textblock line 2
            </div>
          </div>
        </div>
      </div>
    `);

    expect(new HtmlDivFormatter({ key: 'Eb' }).format(exampleSongSymbol)).toEqual(expectedChordSheet);
  });

  it('can render in a different key (solfege chords)', () => {
    const expectedChordSheet = stripHTML(`
      <h1 class="title">Let it be</h1>
      <h2 class="subtitle">ChordSheetJS example version</h2>
      <div class="chord-sheet">
        <div class="paragraph">
          <div class="row">
            <div class="column">
              <div class="chord"></div>
              <div class="lyrics">Written by: </div>
            </div>
            <div class="column">
              <div class="chord"></div>
              <div class="lyrics">John Lennon,Paul McCartney</div>
            </div>
          </div>
        </div>
        <div class="paragraph verse">
          <div class="row">
            <h3 class="label">Verse 1</h3>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord"></div>
              <div class="lyrics">Let it </div>
            </div>
            <div class="column">
              <div class="chord">Dom</div>
              <div class="lyrics">be, let it </div>
            </div>
            <div class="column">
              <div class="chord">Mib/Sib</div>
              <div class="lyrics">be, let it </div>
            </div>
            <div class="column">
              <div class="chord">Lab</div>
              <div class="lyrics">be, let it </div>
            </div>
            <div class="column">
              <div class="chord">Mib</div>
              <div class="lyrics">be</div>
            </div>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord">Fa</div>
              <div class="lyrics">Whisper </div>
            </div>

            <div class="column">
              <div class="annotation">strong</div>
              <div class="lyrics">words of </div>
            </div>
            <div class="column">
              <div class="chord">Sib</div>
              <div class="lyrics">wis</div>
            </div>
            <div class="column">
              <div class="chord">Do</div>
              <div class="lyrics">dom, let it </div>
            </div>
            <div class="column">
              <div class="chord">Sib</div>
              <div class="lyrics">be </div>
            </div>
            <div class="column">
              <div class="chord">Fa/La</div>
              <div class="lyrics"> </div>
            </div>
            <div class="column">
              <div class="chord">Solm</div>
              <div class="lyrics"> </div>
            </div>
            <div class="column">
              <div class="chord">Fa</div>
              <div class="lyrics"></div>
            </div>
          </div>
        </div>

        <div class="paragraph chorus">
          <div class="row">
            <div class="comment">Breakdown</div>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord">Solm</div>
              <div class="lyrics">Whisper words of </div>
            </div>
            <div class="column">
              <div class="chord">Lab</div>
              <div class="lyrics">wisdom, let it </div>
            </div>
            <div class="column">
              <div class="chord">Mib</div>
              <div class="lyrics">be </div>
            </div>
            <div class="column">
              <div class="chord">Sib</div>
              <div class="lyrics"></div>
            </div>
          </div>
        </div>

        <div class="paragraph chorus">
          <div class="row">
            <h3 class="label">Chorus 2</h3>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord">Solm</div>
              <div class="lyrics">Whisper words of </div>
            </div>
            <div class="column">
              <div class="chord">Lab</div>
              <div class="lyrics">wisdom, let it </div>
            </div>
            <div class="column">
              <div class="chord">Mib</div>
              <div class="lyrics">be </div>
            </div>
            <div class="column">
              <div class="chord">Sib</div>
              <div class="lyrics"></div>
            </div>
          </div>
        </div>

        <div class="paragraph solo">
          <div class="row">
            <h3 class="label">Solo 1</h3>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord">Sib</div>
              <div class="lyrics">Solo line 1</div>
            </div>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord">Mib</div>
              <div class="lyrics">Solo line 2</div>
            </div>
          </div>
        </div>

        <div class="paragraph tab">
          <div class="row">
            <h3 class="label">Tab 1</h3>
          </div>

          <div class="row">
            <div class="literal">
              Tab line 1<br>
              Tab line 2
            </div>
          </div>
        </div>

        <div class="paragraph abc">
          <div class="row">
            <h3 class="label">ABC 1</h3>
          </div>
          <div class="row">
            <div class="literal">
              ABC line 1<br>
              ABC line 2
            </div>
          </div>
        </div>

        <div class="paragraph ly">
          <div class="row">
            <h3 class="label">LY 1</h3>
          </div>
          <div class="row">
            <div class="literal">
              LY line 1<br>
              LY line 2
            </div>
          </div>
        </div>

        <div class="paragraph bridge">
          <div class="row">
            <h3 class="label">Bridge 1</h3>
          </div>
          <div class="row">
            <div class="column">
              <div class="chord"></div>
              <div class="lyrics">Bridge line</div>
            </div>
          </div>
        </div>

        <div class="paragraph grid">
          <div class="row">
            <h3 class="label">Grid 1</h3>
          </div>
          <div class="row">
            <div class="literal">
              Grid line 1<br>
              Grid line 2
            </div>
          </div>
        </div>

        <div class="paragraph textblock">
          <div class="row">
            <h3 class="label">Disclaimer</h3>
          </div>
          <div class="row">
            <div class="literal">
              Textblock line 1<br>
              Textblock line 2
            </div>
          </div>
        </div>
      </div>
    `);

    expect(new HtmlDivFormatter({ key: 'Mib' }).format(exampleSongSolfege)).toEqual(expectedChordSheet);
  });

  describe('with option useUnicodeModifiers:true', () => {
    it('replaces b with unicode flat', () => {
      const songWithFlats = createSongFromAst([
        [
          chordLyricsPair('Gb', 'Whisper words of wisdom'),
        ],

        [],

        [
          chordLyricsPair('Ebm', 'Whisper words of wisdom'),
        ],
      ]);

      const expectedChordSheet = stripHTML(`
        <div class="chord-sheet">
          <div class="paragraph">
            <div class="row">
              <div class="column">
                <div class="chord">G♭</div>
                <div class="lyrics">Whisper words of wisdom</div>
              </div>
            </div>
          </div>
          <div class="paragraph">
            <div class="row">
              <div class="column">
                <div class="chord">E♭m</div>
                <div class="lyrics">Whisper words of wisdom</div>
              </div>
            </div>
          </div>
        </div>
      `);

      const configuration = { renderBlankLines: false, useUnicodeModifiers: true };
      const formatter = new HtmlDivFormatter(configuration);

      expect(formatter.format(songWithFlats)).toEqual(expectedChordSheet);
    });
  });

  it('can skip chord normalization', () => {
    const songWithSus2 = createSongFromAst([
      [chordLyricsPair('Asus2', 'Let it be')],
    ]);

    const expectedHTML = stripHTML(`
      <div class="chord-sheet">
        <div class="paragraph">
          <div class="row">
            <div class="column">
              <div class="chord">Asus2</div>
              <div class="lyrics">Let it be</div>
            </div>
          </div>
        </div>
      </div>
    `);

    const formatted = new HtmlDivFormatter({ normalizeChords: false }).format(songWithSus2);

    expect(formatted).toEqual(expectedHTML);
  });

  it('does not render empty section labels', () => {
    const song = createSongFromAst([
      ...section('tab', '', {}, 'Line 1\nLine 2'),
    ]);

    const expectedOutput = html`
      <div class="chord-sheet">
        <div class="paragraph tab">
          <div class="row">
            <div class="literal">
              Line 1<br>
              Line 2
            </div>
          </div>
        </div>
      </div>
    `;

    expect(new HtmlDivFormatter().format(song)).toEqual(expectedOutput);
  });

  it('renders SVG content un-escaped', () => {
    const song = createSongFromAst([
      ...section('svg', 'Alert', {}, '<svg xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="40"/></svg>'),
    ]);

    const expectedOutput = html`
      <div class="chord-sheet">
        <div class="paragraph svg">
          <div class="row">
            <h3 class="label">Alert</h3>
          </div>
          <div class="row">
            <div class="literal">
              <svg xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="40"/></svg>
            </div>
          </div>
        </div>
      </div>
    `;

    expect(new HtmlDivFormatter().format(song)).toEqual(expectedOutput);
  });

  it('renders image directive with src attribute', () => {
    const song = createSongFromAst([
      [tag('image', '', { src: 'myimage.png' })],
    ]);

    const expectedOutput = html`
      <div class="chord-sheet">
        <div class="paragraph">
          <div class="row">
            <div class="image"><img src="myimage.png"></div>
          </div>
        </div>
      </div>
    `;

    expect(new HtmlDivFormatter().format(song)).toEqual(expectedOutput);
  });

  it('renders image directive with width and height attributes', () => {
    const song = createSongFromAst([
      [tag('image', '', { src: 'photo.jpg', width: '200', height: '150' })],
    ]);

    const expectedOutput = html`
      <div class="chord-sheet">
        <div class="paragraph">
          <div class="row">
            <div class="image"><img src="photo.jpg" width="200" height="150"></div>
          </div>
        </div>
      </div>
    `;

    expect(new HtmlDivFormatter().format(song)).toEqual(expectedOutput);
  });

  it('renders image directive with value-based src', () => {
    const song = createSongFromAst([
      [tag('image', 'myimage.png')],
    ]);

    const expectedOutput = html`
      <div class="chord-sheet">
        <div class="paragraph">
          <div class="row">
            <div class="image"><img src="myimage.png"></div>
          </div>
        </div>
      </div>
    `;

    expect(new HtmlDivFormatter().format(song)).toEqual(expectedOutput);
  });

  describe('delegates', () => {
    it('passes literal ABC notation to the delegate when section attributes omit the colon', () => {
      const song = new ChordProParser().parse(heredoc`
        {start_of_abc label="Intro"}
        [K:C] C D
        {end_of_abc}
      `);
      const abc = jest.fn((notation: string) => notation);

      new HtmlDivFormatter({ delegates: { abc } }).format(song);

      expect(abc).toHaveBeenCalledWith('[K:C] C D');
    });

    [ABC, GRID, LILYPOND, SVG, TAB, TEXTBLOCK].forEach((type) => {
      describe(`for ${type}`, () => {
        it('uses a configured delegate', () => {
          const song = createSongFromAst([
            ...section(type as ContentType, `${type} section`, {}, `${type} line 1\n${type} line 2`),
          ]);

          const configuration = {
            delegates: {
              [type]: (content: string) => content.toUpperCase(),
            },
          };

          const expectedOutput = html`
            <div class="chord-sheet">
              <div class="paragraph ${type}">
                <div class="row">
                  <h3 class="label">${type} section</h3>
                </div>

                <div class="row">
                  <div class="literal">
                    ${type.toUpperCase()} LINE 1<br>
                    ${type.toUpperCase()} LINE 2
                  </div>
                </div>
              </div>
            </div>
          `;

          expect(new HtmlDivFormatter(configuration).format(song)).toEqual(expectedOutput);
        });

        it('defaults to the default delegate', () => {
          const song = createSongFromAst([
            ...section(type as ContentType, `${type} section`, {}, `${type} line 1\n${type} line 2`),
          ]);

          const configuration = {};

          const expectedOutput = html`
            <div class="chord-sheet">
              <div class="paragraph ${type}">
                <div class="row">
                  <h3 class="label">${type} section</h3>
                </div>

                <div class="row">
                  <div class="literal">
                    ${type} line 1<br>
                    ${type} line 2
                  </div>
                </div>
              </div>
            </div>
          `;

          expect(new HtmlDivFormatter(configuration).format(song)).toEqual(expectedOutput);
        });
      });
    });
  });

  describe('rhythm symbols', () => {
    it('renders rhythm symbols with rhythm-symbol class instead of chord class', () => {
      const song = createSongFromAst([
        [
          { type: 'chordLyricsPair', chords: 'Am', lyrics: '' },
          {
            type: 'chordLyricsPair', chords: '/', lyrics: '', isRhythmSymbol: true,
          },
          {
            type: 'chordLyricsPair', chords: '/', lyrics: '', isRhythmSymbol: true,
          },
          {
            type: 'chordLyricsPair', chords: '|', lyrics: '', isRhythmSymbol: true,
          },
        ],
      ]);

      const formatted = new HtmlDivFormatter().format(song);

      expect(formatted).toContain('<div class="chord">Am</div>');
      expect(formatted).toContain('<div class="rhythm-symbol rhythm-symbol-continuation">/</div>');
      expect(formatted).toContain('<div class="barline barline-single">|</div>');
      expect(formatted).not.toMatch(/<div class="chord">[/|]<\/div>/);
    });

    it('allows customizing the rhythm symbol CSS class', () => {
      const song = createSongFromAst([
        [
          {
            type: 'chordLyricsPair', chords: '/', lyrics: '', isRhythmSymbol: true,
          },
        ],
      ]);

      const formatted = new HtmlDivFormatter({ cssClasses: { rhythmSymbol: 'custom-rhythm' } }).format(song);

      expect(formatted).toContain('<div class="custom-rhythm custom-rhythm-continuation">/</div>');
    });

    it('uses semantic classes for non-chord tokens', () => {
      const song = createSongFromAst([[
        { type: 'chordLyricsPair', chords: ':||', lyrics: '' },
        { type: 'chordLyricsPair', chords: '(6x)', lyrics: '' },
        { type: 'chordLyricsPair', chords: 'N.C.', lyrics: '' },
      ]]);

      const formatted = new HtmlDivFormatter().format(song);

      expect(formatted).toContain('<div class="barline barline-repeat-end">:||</div>');
      expect(formatted).toContain('<div class="instruction instruction-repeat-count">(6x)</div>');
      expect(formatted).toContain('<div class="no-chord no-chord-marker">N.C.</div>');
      expect(formatted).not.toContain('<div class="chord">(6x)</div>');
    });

    it('allows customizing semantic token CSS classes', () => {
      const song = createSongFromAst([[
        { type: 'chordLyricsPair', chords: ':||', lyrics: '' },
        { type: 'chordLyricsPair', chords: '(6x)', lyrics: '' },
        { type: 'chordLyricsPair', chords: 'N.C.', lyrics: '' },
      ]]);
      const formatter = new HtmlDivFormatter({
        cssClasses: { barline: 'repeat', instruction: 'cue', noChord: 'none' },
      });

      const formatted = formatter.format(song);

      expect(formatted).toContain('<div class="repeat repeat-repeat-end">:||</div>');
      expect(formatted).toContain('<div class="cue cue-repeat-count">(6x)</div>');
      expect(formatted).toContain('<div class="none none-marker">N.C.</div>');
    });
  });

  describe('pango markup', () => {
    it('converts pango markup in lyrics to HTML', () => {
      const song = createSongFromAst([
        [chordLyricsPair('C', 'Roses are <span color="red">red</span>')],
      ]);

      const formatted = new HtmlDivFormatter().format(song);

      expect(formatted).toContain('Roses are <span style="color: red">red</span>');
    });

    it('converts pango bold tags in lyrics', () => {
      const song = createSongFromAst([
        [chordLyricsPair('G', '<b>bold text</b>')],
      ]);

      const formatted = new HtmlDivFormatter().format(song);

      expect(formatted).toContain('<b>bold text</b>');
    });

    it('uses a custom pangoRenderer when provided', () => {
      const song = createSongFromAst([
        [chordLyricsPair('C', 'Roses are <span color="red">red</span>')],
      ]);

      const customRenderer = {
        convert: (text: string) => text.replace(/<span color="red">/g, '<span class="red">'),
      };

      const formatted = new HtmlDivFormatter({ pangoRenderer: customRenderer }).format(song);

      expect(formatted).toContain('Roses are <span class="red">red</span>');
      expect(formatted).not.toContain('style="color: red"');
    });
  });
});
