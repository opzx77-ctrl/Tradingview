package app.malgeum.core

/**
 * 위드마크 공식으로 추정하는 혈중알코올농도(%).
 *
 * 분해 속도는 사람마다 달라서 하나로 단정하지 않는다. 평균(0.015%/h)과 느린 사람(0.010%/h)
 * 두 가지로 계산해 시간의 범위를 보여준다. 흡수 시간은 무시하고 마지막 잔에서 다 흡수됐다고 본다.
 */
object Alcohol {
    const val AVERAGE = 0.015
    const val SLOW = 0.010

    /** 이 양을 마셨을 때 올라가는 농도 */
    fun rise(grams: Double, p: Profile): Double = grams / (p.weightKg * 1000.0 * p.sex.bodyWater) * 100

    fun levelAt(logs: List<DrinkLog>, p: Profile, at: Long, perHour: Double): Double {
        var level = 0.0
        var t = 0L
        for (log in logs.sortedBy { it.at }) {
            if (log.at > at) break
            level = decay(level, log.at - t, perHour) + rise(log.myGrams, p)
            t = log.at
        }
        return decay(level, at - t, perHour)
    }

    /** 지금 상태에서 더 안 마실 때 0이 되는 시각. 이미 0이면 [at] 그대로. */
    fun clearAt(logs: List<DrinkLog>, p: Profile, at: Long, perHour: Double): Long =
        at + hoursToMs(levelAt(logs, p, at, perHour) / perHour)

    /** 알코올이 몸에 있던 구간들. 겹치는 술자리는 하나로 이어진다. */
    fun intervals(logs: List<DrinkLog>, p: Profile, perHour: Double): List<LongRange> {
        val out = mutableListOf<LongRange>()
        for (log in logs.sortedBy { it.at }) {
            val prev = out.lastOrNull()
            val end = clearAt(logs, p, log.at, perHour)
            if (prev != null && log.at <= prev.last) out[out.lastIndex] = prev.first..end
            else out += log.at..end
        }
        return out
    }

    /** [from, to) 사이에 알코올이 남아 있던 시간(ms) */
    fun residualMs(logs: List<DrinkLog>, p: Profile, from: Long, to: Long, perHour: Double): Long =
        intervals(logs, p, perHour).sumOf { (minOf(it.last, to) - maxOf(it.first, from)).coerceAtLeast(0) }

    fun hoursToMs(h: Double): Long = (h * HOUR).toLong()
    private fun decay(level: Double, ms: Long, perHour: Double) =
        (level - perHour * ms / HOUR.toDouble()).coerceAtLeast(0.0)
}

object Streak {
    /** 금주 시계의 시작점: 마지막으로 마신 때 */
    fun startOf(data: AppData): Long = maxOf(data.profile.startAt, data.logs.maxOfOrNull { it.at } ?: 0)

    /** 처음 설정할 때 답한 술처럼, 양을 모르는 술이 아직 몸에 있을 수 있는지 */
    fun unknownDrink(data: AppData, now: Long): Boolean =
        now - data.profile.startAt < DAY && data.logs.none { kotlin.math.abs(it.at - data.profile.startAt) < 12 * HOUR }

    fun longest(data: AppData, now: Long): Long {
        val points = (data.logs.map { it.at } + data.profile.startAt).filter { it > 0 }.sorted() + now
        return points.zipWithNext { a, b -> b - a }.maxOrNull()?.coerceAtLeast(0) ?: 0
    }
}
