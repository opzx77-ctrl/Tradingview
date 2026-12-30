package app.malgeum.vision

import app.malgeum.core.DrinkType

data class Box(val left: Float, val top: Float, val right: Float, val bottom: Float) {
    val area get() = (right - left).coerceAtLeast(0f) * (bottom - top).coerceAtLeast(0f)
    fun contains(x: Float, y: Float) = x in left..right && y in top..bottom
    fun overlap(o: Box): Float =
        Box(maxOf(left, o.left), maxOf(top, o.top), minOf(right, o.right), minOf(bottom, o.bottom)).area
}

/** 병 안쪽 픽셀 중 각 색이 차지하는 비율 */
data class ColorMix(val green: Float, val brown: Float, val dark: Float, val pale: Float) {
    companion object {
        fun of(pixels: IntArray): ColorMix {
            if (pixels.isEmpty()) return ColorMix(0f, 0f, 0f, 0f)
            var g = 0; var b = 0; var d = 0; var p = 0
            for (c in pixels) {
                val r = (c shr 16 and 255) / 255f; val gr = (c shr 8 and 255) / 255f; val bl = (c and 255) / 255f
                val v = maxOf(r, gr, bl); val delta = v - minOf(r, gr, bl)
                val s = if (v == 0f) 0f else delta / v
                val h = when {
                    delta == 0f -> 0f
                    v == r -> (60 * (gr - bl) / delta + 360) % 360
                    v == gr -> 60 * (bl - r) / delta + 120
                    else -> 60 * (r - gr) / delta + 240
                }
                if (h > 70 && h < 175 && s > .25f && v > .12f) g++
                if (h < 45 && s > .35f && v > .08f && v < .65f) b++
                if (v < .2f) d++
                if (v > .7f && s < .2f) p++
            }
            val n = pixels.size.toFloat()
            return ColorMix(g / n, b / n, d / n, p / n)
        }
    }
}

/** 병 하나의 판정 결과. [type]이 null이면 술이 아닌 것으로 본다. */
sealed interface Verdict {
    data class Drink(val type: DrinkType) : Verdict
    data object NotAlcohol : Verdict
    /** 병이 아니라 잔 */
    data object Glass : Verdict
}

/**
 * 라벨 글자 → 모양과 색 순서로 술 종류를 정한다.
 * 숫자들은 Open Images 사진으로 맞췄다(README의 '인식 정확도' 참고).
 */
object BottleRules {
    private val brands: List<Pair<Verdict, List<String>>> = listOf(
        // 술이 아닌 것을 먼저 거른다.
        Verdict.NotAlcohol to listOf("생수", "삼다수", "아이시스", "콜라", "coca", "pepsi", "사이다", "sprite", "주스", "juice", "탄산수", "토닉", "tonic", "간장", "식초", "참기름"),
        Verdict.Drink(DrinkType.SOJU) to listOf("참이슬", "이슬", "처음처럼", "진로", "좋은데이", "한라산", "잎새주", "맛있는참", "화요", "소주", "chamisul", "jinro", "soju", "=새로", "=대선", "=c1"),
        Verdict.Drink(DrinkType.MAKGEOLLI) to listOf("막걸리", "지평", "장수", "생탁", "탁주", "느린마을", "국순당", "makgeolli"),
        Verdict.Drink(DrinkType.BEER) to listOf("카스", "테라", "켈리", "하이트", "클라우드", "필라이트", "맥주", "크러시", "한맥", "하이네켄", "버드와이저", "칭따오", "아사히", "기네스", "호가든", "=cass", "=terra", "=kelly", "=hite", "kloud", "=krush", "=beer", "=bier", "lager", "pilsner", "heineken", "budweiser", "tsingtao", "asahi", "guinness", "=stella", "hoegaarden", "=corona", "=1664", "=ale", "=ipa"),
        Verdict.Drink(DrinkType.SPIRIT) to listOf("위스키", "보드카", "데킬라", "whisky", "whiskey", "scotch", "vodka", "tequila", "cognac", "bourbon", "ballantine", "johnnie", "jameson", "absolut", "=rum", "=gin"),
        Verdict.Drink(DrinkType.WINE) to listOf("와인", "샴페인", "=wine", "cabernet", "merlot", "chardonnay", "sauvignon", "chianti", "bordeaux", "=pinot", "shiraz", "syrah", "malbec", "riesling", "prosecco", "champagne", "rioja", "=vino", "chateau", "château", "carmenere", "carmenère"),
    )

    /** 라벨에서 읽은 글자로 판정. '='가 붙은 짧은 이름은 단어가 정확히 같을 때만 인정한다. */
    fun byLabel(text: String): Verdict? {
        val low = text.lowercase()
        val words = low.split(Regex("[^\\p{L}\\p{N}]+")).toSet()
        val joined = low.replace(Regex("\\s+"), "")
        return brands.firstOrNull { (_, names) ->
            names.any { if (it.startsWith("=")) it.drop(1) in words else it in joined }
        }?.first
    }

    /** [shape]는 병 조각에 대한 이미지 분류 점수(ImageNet 이름 → 0..1) */
    fun byLook(shape: Map<String, Float>, c: ColorMix): Verdict {
        fun s(k: String) = shape[k] ?: 0f
        if (s("beer glass") > .3f && s("beer glass") > s("beer bottle")) return Verdict.Glass
        val scores = listOf(
            Verdict.Drink(DrinkType.BEER) to 1.2f * (s("beer bottle") + s("beer glass")) + .5f * c.brown + .12f,
            Verdict.Drink(DrinkType.WINE) to 1.2f * (s("wine bottle") + s("red wine")) + .3f * c.dark,
            Verdict.Drink(DrinkType.SOJU) to if (c.green > .3f) 1.1f * c.green else 0f,
            Verdict.Drink(DrinkType.MAKGEOLLI) to .4f * c.pale,
            Verdict.Drink(DrinkType.SPIRIT) to .6f * s("whiskey jug"),
            Verdict.NotAlcohol to s("water bottle") + s("pop bottle"),
        )
        return scores.maxBy { it.second }.first
    }

    fun judge(label: String, shape: Map<String, Float>, color: ColorMix): Verdict = byLabel(label) ?: byLook(shape, color)

    /** 점수 높은 순으로 받아 같은 병을 두 번 잡은 상자와 작은 헛것을 버린다. */
    fun dedupe(boxes: List<Pair<Box, Float>>): List<Box> {
        val kept = mutableListOf<Box>()
        val largest = boxes.maxOfOrNull { it.first.area } ?: 0f
        // 확신이 낮은데 가장 큰 병의 10분의 1도 안 되면 배경의 불빛 같은 것이다.
        for ((b, _) in boxes.filterNot { (b, score) -> score < .4f && b.area < largest * .1f }.sortedByDescending { it.second }) {
            if (kept.none { val i = it.overlap(b); i / (it.area + b.area - i) > .45f || i / minOf(it.area, b.area) > .75f }) kept += b
        }
        return kept
    }
}
