package app.malgeum.ui

import app.malgeum.core.*
import java.time.*
import java.time.format.DateTimeFormatter
import java.util.Locale

val zone: ZoneId get() = ZoneId.systemDefault()
fun Long.date(): LocalDate = Instant.ofEpochMilli(this).atZone(zone).toLocalDate()
fun LocalDate.startMs(): Long = atStartOfDay(zone).toInstant().toEpochMilli()
fun Long.pattern(p: String): String = Instant.ofEpochMilli(this).atZone(zone).format(DateTimeFormatter.ofPattern(p, Locale.KOREAN))

/** 끝나는 시각은 실제보다 이르게 보이지 않도록 다음 정시로 올린다. */
fun Long.upToHour(): Long = Instant.ofEpochMilli(this).atZone(zone).let { z ->
    val t = z.truncatedTo(java.time.temporal.ChronoUnit.HOURS)
    (if (t == z) t else t.plusHours(1)).toInstant().toEpochMilli()
}

/** "오늘 오후 3시", "내일 오전 9시", "12월 3일 오후 1시" (정시로 올림) */
fun Long.clock(now: Long): String {
    val up = upToHour(); val d = up.date(); val today = now.date()
    val day = when (d) { today -> "오늘"; today.plusDays(1) -> "내일"; today.minusDays(1) -> "어제"; else -> up.pattern("M월 d일") }
    return "$day ${up.pattern("a h시")}"
}

/** "3일 4시간", "5시간", "20분" */
fun span(ms: Long): String {
    val m = (ms.coerceAtLeast(0) + 59_999) / 60_000
    val d = m / 1440; val h = m % 1440 / 60
    return when {
        d > 0 -> if (h > 0) "${d}일 ${h}시간" else "${d}일"
        h > 0 -> "${h}시간"
        else -> "${m}분"
    }
}

/** 두 시간의 범위를 "8~12시간"으로. 한 시간 단위로 올림. */
fun hoursRange(fast: Long, slow: Long): String {
    fun up(ms: Long) = (ms.coerceAtLeast(0) + HOUR - 1) / HOUR
    val a = up(fast); val b = up(slow)
    return if (a == b) "${a}시간" else "$a~${b}시간"
}

fun won(n: Long): String = "%,d원".format(n)
