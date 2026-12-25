import { FontConfiguration } from '../../formatter/configuration';

/**
 * The CSS `font-weight` and `font-style` of a font. A `style` such as `bold` or `bolditalic` sets the weight
 * when the font has no `weight` of its own, the way {@link HtmlElementStyler} draws it. Measurers use this too, so
 * they measure text in the font it is drawn in.
 */
export function cssFontWeightAndStyle(font: Pick<FontConfiguration, 'style' | 'weight'>): {
  fontWeight: string | number;
  fontStyle: string;
} {
  const style = font.style || 'normal';
  const bold = style.includes('bold');
  const italic = style.includes('italic');
  let fontStyle = style;
  if (bold) fontStyle = 'normal';
  if (italic) fontStyle = 'italic';

  return {
    fontWeight: font.weight ?? (bold ? 'bold' : 'normal'),
    fontStyle,
  };
}

export default cssFontWeightAndStyle;
