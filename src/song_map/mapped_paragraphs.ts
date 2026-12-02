import Line from '../chord_sheet/line';
import Paragraph from '../chord_sheet/paragraph';
import Song from '../chord_sheet/song';
import SongMap from './song_map';
import SongMapOccurrence from './song_map_occurrence';
import SongSection from './song_section';
import Tag from '../chord_sheet/tag';
import commentHeading from './comment_heading';

import { RepeatPresentation } from './presentation';
import { isCondensed, occurrenceRuns, repeatLabel } from './repeat_grouping';

function withRepeatCount(item: Tag, isCommentHeading: boolean, count: number): Tag {
  if (item.isSectionStart()) return item.setAttribute('label', repeatLabel(item.label, count));
  if (isCommentHeading) return item.set({ value: repeatLabel(item.value, count) });
  return item;
}

/**
 * Returns the section lines with the repeat count in the heading: the label of the section directive, or the
 * text of the comment heading
 */
function withRepeatLabel(section: SongSection, count: number): Line[] {
  return section.lines.map((line, index) => {
    const clone = line.clone();
    const isCommentHeading = index === 0 && commentHeading(line) !== null;

    clone.items = clone.items.map((item) => (
      item instanceof Tag ? withRepeatCount(item, isCommentHeading, count) : item
    ));

    return clone;
  });
}

/** One block of source lines that a section was read from, by its position in the chart */
interface SourceBlock {
  section: SongSection;
  index: number;
}

/**
 * Builds the paragraphs that a song map describes: one paragraph per occurrence, in performance order.
 * Content that is not part of a section travels along with the next section that the map performs.
 */
class MappedParagraphs {
  static for(song: Song, presentation: RepeatPresentation = 'full'): Paragraph[] {
    return new MappedParagraphs(song, song.songMap, presentation).build();
  }

  private song: Song;

  private songMap: SongMap;

  private presentation: RepeatPresentation;

  private attachments = new Map<SongSection, Line[][]>();

  private rendered = new Map<SongSection, number>();

  private performances = new Map<SongSection, number>();

  private unattached: Line[] = [];

  constructor(song: Song, songMap: SongMap, presentation: RepeatPresentation) {
    this.song = song;
    this.songMap = songMap;
    this.presentation = presentation;
  }

  build(): Paragraph[] {
    this.countPerformances();
    this.collectUnmappedLines();

    const paragraphs = occurrenceRuns(this.songMap.occurrences).flatMap((run) => this.paragraphsForRun(run));

    return [...paragraphs, ...this.paragraphsOf(this.unattached)];
  }

  /**
   * The paragraphs of one run of occurrences. The content that travels along with a performance joins its
   * lines, so content that the chart does not separate by a blank line keeps sharing its paragraph, just like
   * in source order. A condensed run renders one section, which carries the content of every performance it
   * combines.
   */
  private paragraphsForRun(run: SongMapOccurrence[]): Paragraph[] {
    const { section } = run[0];
    const performed = this.rendered.get(section) ?? 0;
    this.rendered.set(section, performed + run.length);

    if (isCondensed(run, this.presentation)) {
      return this.paragraphsOf([
        ...this.attachmentsFor(section, performed, run.length),
        ...withRepeatLabel(section, run.length),
      ]);
    }

    return run.flatMap((_occurrence, index) => this.paragraphsOf([
      ...this.attachmentsFor(section, performed + index, 1),
      ...section.lines,
    ]));
  }

  /**
   * The content that travels along with `count` performances of a section, from `from` in performance order.
   * The last performance also carries the content of the blocks that the map performs no more, so a chart
   * that writes out a section more often than the map performs it does not lose content.
   */
  private attachmentsFor(section: SongSection, from: number, count: number): Line[] {
    const blocks = this.attachments.get(section) ?? [];
    const isLast = from + count >= (this.performances.get(section) ?? 0);

    return (isLast ? blocks.slice(from) : blocks.slice(from, from + count)).flat();
  }

  private countPerformances(): void {
    this.songMap.occurrences.forEach(({ section }) => {
      this.performances.set(section, (this.performances.get(section) ?? 0) + 1);
    });
  }

  /** Builds the paragraphs for a set of lines the same way the source order pipeline does */
  private paragraphsOf(lines: Line[]): Paragraph[] {
    return this.song.linesToParagraphs(lines).filter((paragraph) => !paragraph.isEmpty());
  }

  /**
   * Collects the lines that are not part of a section and attaches them to the block they precede, so they
   * travel along with the performance that renders that block. Lines that no performed block follows stay
   * unattached and are rendered last. A recall line, such as a comment heading that recalls a section, is
   * rendered by the occurrence it adds, so it does not travel along as well.
   */
  private collectUnmappedLines(): void {
    const blocks = this.blocksByLine();
    const performed = new Set(this.songMap.occurrences.map((occurrence) => occurrence.section));
    const recalls = this.recallLineNumbers();
    let pending: Line[] = [];

    this.song.lines.forEach((line) => {
      const block = blocks.get(line);

      if (block && performed.has(block.section)) {
        this.attach(block, pending);
        pending = [];
      } else if (!block && !recalls.has(line.lineNumber) && (line.hasRenderableItems() || line.isEmpty())) {
        pending.push(line);
      }
    });

    this.unattached = pending;
  }

  private recallLineNumbers(): Set<number | null> {
    return new Set(this.songMap.occurrences
      .filter((occurrence) => occurrence.origin === 'recall' && occurrence.lineNumber !== null)
      .map((occurrence) => occurrence.lineNumber));
  }

  private attach({ section, index }: SourceBlock, lines: Line[]): void {
    if (lines.length === 0) return;

    const attachments = this.attachments.get(section) ?? [];
    attachments[index] = [...(attachments[index] ?? []), ...lines];
    this.attachments.set(section, attachments);
  }

  /** Maps every source line of a section to the block it belongs to */
  private blocksByLine(): Map<Line, SourceBlock> {
    const blocks = new Map<Line, SourceBlock>();

    this.songMap.sections.forEach((section) => {
      section.sourceBlocks.forEach((lines, index) => {
        lines.forEach((line) => blocks.set(line, { section, index }));
      });
    });

    return blocks;
  }
}

export default MappedParagraphs;
