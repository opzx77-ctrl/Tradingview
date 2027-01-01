package app.malgeum.core

/** 술 종류. 용량과 도수는 가장 흔한 한 병 기준이다. */
enum class DrinkType(val label: String, val ml: Int, val abv: Double) {
    SOJU("소주", 360, 16.0),
    BEER("맥주", 500, 4.5),
    WINE("와인", 750, 13.0),
    MAKGEOLLI("막걸리", 750, 6.0),
    SPIRIT("양주", 700, 40.0);

    /** 한 병에 든 순수 알코올(g). 알코올의 밀도는 0.7894 g/ml. */
    val gramsPerBottle: Double get() = ml * abv / 100 * 0.7894
}

/** 술자리 한 번. [bottles]는 테이블 전체 병 수, 내 몫은 [people]로 나눈다. */
data class DrinkLog(
    val id: Long,
    /** 마지막 잔을 마신 시각(epoch ms) */
    val at: Long,
    val bottles: Map<DrinkType, Double>,
    val people: Int = 1,
) {
    val myGrams: Double get() = bottles.entries.sumOf { (t, n) -> t.gramsPerBottle * n } / people
    fun myBottles(type: DrinkType): Double = (bottles[type] ?: 0.0) / people
}

enum class Sex(val label: String, val bodyWater: Double) { MALE("남성", 0.68), FEMALE("여성", 0.55) }

/** 나무를 심을 병의 모양 */
enum class BottleStyle(val label: String, val glass: Glass) {
    SOJU("소주병", Glass.GREEN), BEER("맥주병", Glass.BROWN), WINE("와인병", Glass.OLIVE), CHAMPAGNE("샴페인병", Glass.GREEN),
    MAKGEOLLI("막걸리병", Glass.WHITE), WHISKY("양주병", Glass.CLEAR), GOURD("호리병", Glass.WHITE), CAN("맥주캔", Glass.BLUE)
}

enum class Glass(val label: String) { GREEN("초록"), BROWN("갈색"), OLIVE("올리브"), CLEAR("투명"), BLUE("파랑"), PINK("분홍"), WHITE("도자기") }

data class BottleLook(val style: BottleStyle = BottleStyle.SOJU, val glass: Glass = style.glass)

data class Profile(
    val sex: Sex = Sex.MALE,
    val weightKg: Int = 70,
    /** 앱을 시작할 때 답한 '마지막으로 마신 때' */
    val startAt: Long = 0,
    /** 일주일 평균 술값(원) */
    val weeklySpend: Int = 50_000,
    val onboarded: Boolean = false,
    val bottle: BottleLook = BottleLook(),
)

data class AppData(
    val profile: Profile = Profile(),
    val logs: List<DrinkLog> = emptyList(),
    /** 끝낸 공부의 id. 하나마다 풍경에 새가 한 마리 온다. */
    val learned: Set<String> = emptySet(),
    /** 열리는 장면까지 본 풍경의 순서. 아직 정하지 않았으면 -1. */
    val seen: Int = -1,
)

const val HOUR = 3_600_000L
const val DAY = 24 * HOUR

/** 1.0 → "1", 1.5 → "1.5", 0.333 → "0.3" */
fun Double.short(): String {
    val r = Math.round(this * 10) / 10.0
    return if (r == Math.floor(r)) r.toLong().toString() else r.toString()
}

fun Map<DrinkType, Double>.describe(): String =
    DrinkType.entries.filter { (this[it] ?: 0.0) > 0 }.joinToString(", ") { "${it.label} ${this[it]!!.short()}병" }
