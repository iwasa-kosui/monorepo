"""
Dela Gothic One の「ケ」は「ク」とほとんど同じ形で、カケハシがカクハシと読めてしまう。
3画目（右上から左下への払い）の書き出しを横棒の中ほどまで左へ寄せ、横棒が右に突き出たケにして、
ケ1文字だけのフォント（public/fonts/kagatsuku-ke.woff2）に書き出す。

  python -m pip install fonttools brotli
  python scripts/make-ke-font.py

元のフォントは SIL Open Font License 1.1。作ったフォントも同じライセンスで、名前は変えてある。
"""

from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "node_modules/@fontsource/dela-gothic-one/files/dela-gothic-one-119-400-normal.woff2"
OUTPUT = ROOT / "public/fonts/kagatsuku-ke.woff2"
FAMILY = "Kagatsuku Ke"

KE = 0x30B1
# 横棒の下の辺。これより下にある払いの点を左へ寄せる
BAR_BOTTOM = 463
# 払いの書き出しを寄せる量（em は 1000）
SHIFT = 190
# 払いの終わり（左下）は動かさない
SWEEP_END = 60


def shift_of(y: float) -> float:
    """高さに応じた寄せ量。横棒の下で最大、左下の払いの終わりで 0"""
    t = (y - SWEEP_END) / (BAR_BOTTOM - SWEEP_END)
    return SHIFT * max(0.0, min(1.0, t))


def main() -> None:
    font = TTFont(SOURCE)
    glyph_name = font.getBestCmap()[KE]
    glyf = font["glyf"]
    glyph = glyf[glyph_name]
    coordinates, ends, _ = glyph.getCoordinates(glyf)

    # 外側の輪郭: 4〜11 番目の点が払いの外側の辺（(918,463) から左下の (143,-16) まで）
    # 内側の輪郭（12 番目以降）: 払いの内側の辺は x が 450 より右の点
    outer_end = ends[0]
    for index, (x, y) in enumerate(coordinates):
        in_sweep = 3 <= index <= 10 if index <= outer_end else x > 450 or (x, y) == (470, 269)
        if in_sweep and y <= BAR_BOTTOM:
            coordinates[index] = (x - shift_of(y), y)
    glyph.coordinates = coordinates
    glyph.recalcBounds(glyf)

    options = subset.Options()
    options.flavor = "woff2"
    options.name_IDs = ["*"]
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=[KE])
    subsetter.subset(font)
    for record in font["name"].names:
        if record.nameID in (1, 4, 16):
            record.string = FAMILY
        elif record.nameID == 6:
            record.string = FAMILY.replace(" ", "")
    font.flavor = "woff2"
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    font.save(OUTPUT)
    print(f"{OUTPUT.relative_to(ROOT)} を作った")


if __name__ == "__main__":
    main()
