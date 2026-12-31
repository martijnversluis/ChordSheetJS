import ChordDiagram, { ChordDiagramDefinition } from '../../src/chord_diagram/chord_diagram';

function renderDiagram(definition: Partial<ChordDiagramDefinition>) {
  const diagram = new ChordDiagram(definition);
  const renderer = {
    circle: jest.fn(), line: jest.fn(), rect: jest.fn(), text: jest.fn(),
  };

  diagram.render(renderer);

  return { diagram, renderer };
}

describe('ChordDiagram string spacing', () => {
  [3, 4, 5, 6].forEach((stringCount) => {
    it(`extends a full barre equally far past both sides of a neck with ${stringCount} strings`, () => {
      const { diagram, renderer } = renderDiagram({
        stringCount,
        barres: [{ from: 1, to: stringCount as 3 | 4 | 5 | 6, fret: 1 }],
        baseFret: 5,
      });

      const [{ x, width }] = renderer.rect.mock.calls[0];

      expect(diagram.neckX - x).toBeCloseTo(12);
      expect((x + width) - (diagram.neckX + diagram.config.neckWidth)).toBeCloseTo(12);
    });
  });

  it('extends a barre at most halfway to the next string', () => {
    const { diagram, renderer } = renderDiagram({
      stringCount: 12,
      barres: [{ from: 3, to: 5, fret: 1 }],
      baseFret: 5,
    });

    const [{ x, width }] = renderer.rect.mock.calls[0];

    expect(x).toBeCloseTo(diagram.neckX + (1.5 * diagram.stringSpacing));
    expect(width).toBeCloseTo(3 * diagram.stringSpacing);
  });

  it('renders a single string at the start of the neck', () => {
    const { diagram, renderer } = renderDiagram({
      stringCount: 1,
      openStrings: [1],
      unusedStrings: [1],
      markers: [{ string: 1, fret: 3, finger: 1 }],
      barres: [{ from: 1, to: 1, fret: 1 }],
      baseFret: 1,
    });

    const lineXs = renderer.line.mock.calls.flatMap(([{ x1, x2 }]) => [x1, x2]);
    const otherXs = [renderer.circle, renderer.rect].flatMap(({ mock }) => mock.calls.map(([{ x }]) => x));
    const textXs = renderer.text.mock.calls.map(([, { x }]) => x);

    expect([...lineXs, ...otherXs, ...textXs].every(Number.isFinite)).toBe(true);
    expect(renderer.line).toHaveBeenCalledWith(expect.objectContaining({ x1: diagram.neckX, x2: diagram.neckX }));
  });
});
