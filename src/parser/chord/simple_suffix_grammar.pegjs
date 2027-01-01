ChordSuffix
  = quality:Quality extensions:$(Extensions*) {
      return { quality: quality || null, extensions: extensions || null };
    }

Quality
  = $(SuspendedQuality / MinorQuality / MajorQuality / HalfDiminishedQuality / DiminishedQuality / AugmentedQuality)
  / ""

SuspendedQuality
  = "sus4"i / "sus2"i / "sus"i

MajorQuality
  = "major"i / "Majj" / "maj"i / "ma"i !"dd"i / "M" / "Δ" / "∆" / "△"

MinorQuality
  = "minor"i / "min"i / "mi"i / "m" &"add"i / "m" !"a"i / "-" !"5"

HalfDiminishedQuality
  = "ø" / "⌀"

DiminishedQuality
  = "dim"i / "°" / "o"i

AugmentedQuality
  = "aug"i

Extensions
  = "(" ExtensionAtom+ ")"
  / ExtensionAtom+

ExtensionAtom
  = "triangle"i
  / "major"i / "minor"i
  / "unis"i
  / ("add"i / "omit"i) &([0-9#b+\-♭♯])
  / ("dom"i / "no"i) &[0-9]
  / "sus"i / "maj"i / "min"i / "aug"i / "dim"i / "alt"i
  / "ma"i !"dd"i / "mi"i
  / "M"
  / [bo] &[0-9]
  / "x" ![a-zA-Z]
  / [0-9#\+\-♭♯Δ∆△°ø⌀]+
