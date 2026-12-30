package app.malgeum

import app.malgeum.core.DrinkType
import app.malgeum.vision.*
import org.junit.Assert.*
import org.junit.Test

class BottleRulesTest {
    private fun drink(t: DrinkType) = Verdict.Drink(t)
    private val none = ColorMix(0f, 0f, 0f, 0f)

    @Test fun `라벨 글자로 종류를 안다`() {
        assertEquals(drink(DrinkType.SOJU), BottleRules.byLabel("참이슬 fresh"))
        assertEquals(drink(DrinkType.SOJU), BottleRules.byLabel("처음 처럼"))
        assertEquals(drink(DrinkType.BEER), BottleRules.byLabel("Cass FRESH"))
        assertEquals(drink(DrinkType.WINE), BottleRules.byLabel("2019 CABERNET SAUVIGNON"))
        assertEquals(drink(DrinkType.MAKGEOLLI), BottleRules.byLabel("장수 생막걸리"))
        assertEquals(Verdict.NotAlcohol, BottleRules.byLabel("제주 삼다수"))
    }

    @Test fun `짧은 이름은 다른 단어 속에서 찾지 않는다`() {
        assertNull(BottleRules.byLabel("새로운 맛"))
        assertNull(BottleRules.byLabel("original female trump"))
        assertEquals(drink(DrinkType.SOJU), BottleRules.byLabel("새로 제로슈거"))
    }

    @Test fun `글자가 없으면 색과 모양으로 정한다`() {
        assertEquals(drink(DrinkType.SOJU), BottleRules.judge("", mapOf("beer bottle" to .2f), ColorMix(.7f, 0f, .1f, .1f)))
        assertEquals(drink(DrinkType.BEER), BottleRules.judge("", mapOf("beer bottle" to .4f), ColorMix(0f, .5f, .3f, 0f)))
        assertEquals(drink(DrinkType.WINE), BottleRules.judge("", mapOf("wine bottle" to .3f, "red wine" to .4f), ColorMix(0f, .1f, .6f, 0f)))
        assertEquals(Verdict.Glass, BottleRules.judge("", mapOf("beer glass" to .6f), none))
    }

    @Test fun `라벨이 색보다 먼저다`() =
        assertEquals(drink(DrinkType.BEER), BottleRules.judge("Heineken", emptyMap(), ColorMix(.9f, 0f, 0f, 0f)))

    @Test fun `색 비율`() {
        val c = ColorMix.of(intArrayOf(0xFF1F9A5A.toInt(), 0xFF7A3E10.toInt(), 0xFF101010.toInt(), 0xFFFAFAFA.toInt()))
        assertEquals(ColorMix(.25f, .25f, .25f, .25f), c)
    }

    @Test fun `겹친 상자는 하나만 남긴다`() {
        val a = Box(0f, 0f, 10f, 30f)
        assertEquals(listOf(a, Box(20f, 0f, 30f, 30f)), BottleRules.dedupe(listOf(Box(1f, 1f, 10f, 29f) to .4f, a to .9f, Box(20f, 0f, 30f, 30f) to .5f)))
    }

    @Test fun `배경의 작은 헛것은 버리고 멀리 있는 확실한 병은 남긴다`() {
        val main = Box(0f, 0f, 100f, 300f); val speck = Box(200f, 0f, 220f, 60f); val far = Box(300f, 0f, 320f, 60f)
        assertEquals(listOf(main, far), BottleRules.dedupe(listOf(main to .39f, speck to .3f, far to .6f)).sortedBy { it.left })
    }
}
