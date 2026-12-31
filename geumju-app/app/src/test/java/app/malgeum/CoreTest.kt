package app.malgeum

import app.malgeum.core.*
import org.junit.Assert.*
import org.junit.Test

class CoreTest {
    private val man = Profile(Sex.MALE, 70)
    private val t0 = 1_800_000_000_000L
    private fun log(at: Long, people: Int = 1, vararg b: Pair<DrinkType, Double>) = DrinkLog(at, at, b.toMap(), people)

    @Test fun `소주 한 병은 알코올 45g이고 70kg 남성에게 약 0_096퍼센트`() {
        assertEquals(45.47, DrinkType.SOJU.gramsPerBottle, .01)
        assertEquals(.0955, Alcohol.rise(DrinkType.SOJU.gramsPerBottle, man), .0005)
    }

    @Test fun `같은 양이면 여성과 가벼운 사람이 더 오래 걸린다`() {
        val l = listOf(log(t0, 1, DrinkType.SOJU to 1.0))
        val base = Alcohol.clearAt(l, man, t0, Alcohol.SLOW)
        assertTrue(Alcohol.clearAt(l, man.copy(sex = Sex.FEMALE), t0, Alcohol.SLOW) > base)
        assertTrue(Alcohol.clearAt(l, man.copy(weightKg = 50), t0, Alcohol.SLOW) > base)
    }

    @Test fun `넷이 나누면 내 몫은 4분의 1`() {
        assertEquals(DrinkType.SOJU.gramsPerBottle, log(t0, 4, DrinkType.SOJU to 4.0).myGrams, 1e-9)
    }

    @Test fun `분해가 끝나면 0이고 음수가 되지 않는다`() {
        val l = listOf(log(t0, 1, DrinkType.BEER to 1.0))
        val end = Alcohol.clearAt(l, man, t0, Alcohol.AVERAGE)
        assertEquals(0.0, Alcohol.levelAt(l, man, end + HOUR, Alcohol.AVERAGE), 0.0)
        assertEquals(0.0, Alcohol.levelAt(l, man, t0 - HOUR, Alcohol.AVERAGE), 0.0)
        assertEquals(end + HOUR, Alcohol.clearAt(l, man, end + HOUR, Alcohol.AVERAGE))
    }

    @Test fun `덜 깬 채 또 마시면 두 술자리가 하나로 이어지고 양이 쌓인다`() {
        val one = log(t0, 1, DrinkType.SOJU to 1.0); val two = log(t0 + 2 * HOUR, 1, DrinkType.SOJU to 1.0)
        val both = listOf(two, one)
        val iv = Alcohol.intervals(both, man, Alcohol.SLOW)
        assertEquals(1, iv.size)
        val alone = Alcohol.clearAt(listOf(one), man, t0, Alcohol.SLOW) - t0
        assertEquals(2.0 * alone, (iv[0].last - iv[0].first).toDouble(), 1000.0)
    }

    @Test fun `잔존 시간은 날짜 경계에서 나뉜다`() {
        val l = listOf(log(t0, 1, DrinkType.SOJU to 1.0))
        val cut = t0 + 3 * HOUR
        val total = Alcohol.clearAt(l, man, t0, Alcohol.SLOW) - t0
        assertEquals(3 * HOUR, Alcohol.residualMs(l, man, t0 - DAY, cut, Alcohol.SLOW))
        assertEquals(total - 3 * HOUR, Alcohol.residualMs(l, man, cut, cut + DAY, Alcohol.SLOW))
    }

    @Test fun `기록을 지우면 금주 시계가 되돌아온다`() {
        val d = AppData(man.copy(startAt = t0), listOf(log(t0 + 5 * DAY, 1, DrinkType.WINE to 1.0)))
        assertEquals(t0 + 5 * DAY, Streak.startOf(d))
        assertEquals(t0, Streak.startOf(d.copy(logs = emptyList())))
        assertEquals(5 * DAY, Streak.longest(d, t0 + 7 * DAY))
        assertEquals(9 * DAY, Streak.longest(d, t0 + 14 * DAY))
    }

    @Test fun `풍경은 정해진 날에 바뀐다`() {
        assertEquals(Stage.NIGHT, Stage.of(-1)); assertEquals(Stage.NIGHT, Stage.of(DAY - 1)); assertEquals(Stage.AFTER_RAIN, Stage.of(DAY))
        assertEquals(Stage.MORNING, Stage.of(7 * DAY)); assertEquals(Stage.AURORA, Stage.of(4000 * DAY))
        assertEquals(1f, Stage.progress(4000 * DAY)); assertEquals(.5f, Stage.progress(2 * DAY), .001f)
    }

    @Test fun `처음 답한 술은 양을 모르니 하루 동안 다 빠졌다고 하지 않는다`() {
        val d = AppData(man.copy(startAt = t0))
        assertTrue(Streak.unknownDrink(d, t0 + HOUR)); assertFalse(Streak.unknownDrink(d, t0 + DAY))
        assertFalse(Streak.unknownDrink(d.copy(logs = listOf(log(t0 - HOUR, 1, DrinkType.BEER to 1.0))), t0 + HOUR))
    }

    @Test fun `공부 내용의 계산이 앱의 계산과 맞는다`() {
        assertEquals(320.0, DrinkType.SOJU.gramsPerBottle * 7, 5.0)
        val l = listOf(log(t0, 1, DrinkType.SOJU to 2.0))
        assertEquals(12.7, (Alcohol.clearAt(l, man, t0, Alcohol.AVERAGE) - t0) / HOUR.toDouble(), .1)
        assertEquals(19.1, (Alcohol.clearAt(l, man, t0, Alcohol.SLOW) - t0) / HOUR.toDouble(), .1)
    }

    @Test fun `공부는 id가 겹치지 않고 정답이 보기 안에 있다`() {
        assertEquals(Lesson.entries.size, Lesson.entries.map { it.id }.toSet().size)
        Lesson.entries.forEach { assertEquals(3, it.cards.size); assertTrue(it.quiz.answer in it.quiz.options.indices) }
        val left = Lesson.HEART
        assertEquals(left, Lesson.suggest(Lesson.entries.map { it.id }.toSet() - left.id))
        assertNotEquals(left, Lesson.suggest(Lesson.entries.map { it.id }.toSet() - left.id, except = left))
    }
}
