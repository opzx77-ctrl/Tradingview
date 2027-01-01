package app.malgeum.ui

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.*
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.*
import app.malgeum.R
import app.malgeum.core.*
import java.time.*

@Composable
fun DaysScreen(data: AppData, now: Long, onRemove: (Long) -> Unit) {
    val today = now.date()
    var month by remember { mutableStateOf(YearMonth.from(today)) }
    var day by remember { mutableStateOf(today) }
    val byDay = remember(data.logs) { data.logs.groupBy { it.at.date() } }
    val since = minOf(data.profile.startAt.date().plusDays(1), data.logs.minOfOrNull { it.at.date() } ?: LocalDate.MAX)

    Page("달력") {
        Panel {
            Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
                IconButton({ month = month.minusMonths(1) }) { Icon(painterResource(R.drawable.ic_left), "이전 달") }
                Text("${month.year}년 ${month.monthValue}월", style = MaterialTheme.typography.titleLarge)
                IconButton({ month = month.plusMonths(1) }, enabled = month < YearMonth.from(today)) { Icon(painterResource(R.drawable.ic_right), "다음 달") }
            }
            Row { listOf("일", "월", "화", "수", "목", "금", "토").forEach { Text(it, Modifier.weight(1f).padding(vertical = 6.dp), textAlign = TextAlign.Center, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant) } }
            val lead = month.atDay(1).dayOfWeek.value % 7
            for (week in 0 until (lead + month.lengthOfMonth() + 6) / 7) Row {
                for (i in 0..6) {
                    val n = week * 7 + i - lead + 1
                    if (n !in 1..month.lengthOfMonth()) Spacer(Modifier.weight(1f)) else {
                        val d = month.atDay(n)
                        val last = byDay.keys.filter { it <= d }.maxOrNull() ?: data.profile.startAt.date()
                        fun dry(x: LocalDate) = x in since..today && x !in byDay
                        DayCell(d, byDay[d].orEmpty(), sober = dry(d), streak = java.time.temporal.ChronoUnit.DAYS.between(last, d).toInt(), before = dry(d.minusDays(1)), after = dry(d.plusDays(1)), future = d > today, today = d == today, on = d == day, residual = residual(data, d, now), Modifier.weight(1f)) { day = d }
                    }
                }
            }
            Spacer(Modifier.height(10.dp))
            Legend()
        }
        Spacer(Modifier.height(12.dp))
        MonthSummary(month, byDay, since, today)
        Spacer(Modifier.height(12.dp))
        DayDetail(day, byDay[day].orEmpty(), data, now, onRemove)
    }
}

/** 그날 몸에 알코올이 있던 시간. 아직 오지 않은 시간은 세지 않는다. */
private fun residual(data: AppData, d: LocalDate, now: Long): Long =
    Alcohol.residualMs(data.logs, data.profile, d.startMs(), minOf(d.plusDays(1).startMs(), now), Alcohol.SLOW)

private val amber = Color(0xFFE9A23B)
/** 새 풍경이 열리는 날에는 꽃이 핀다. */
private val bloomDays = Stage.entries.map { it.afterHours / 24 }.filter { it > 1 }.toSet()

/**
 * 달력 한 칸. 마신 날에는 그 병이, 안 마신 날에는 이어지는 덩굴이 보인다.
 * 몸에 알코올이 있던 시간만큼 칸에 술이 찬다.
 * @param streak 마지막으로 마신 날부터 며칠째인지
 */
@Composable
private fun DayCell(d: LocalDate, logs: List<DrinkLog>, sober: Boolean, streak: Int, before: Boolean, after: Boolean, future: Boolean, today: Boolean, on: Boolean, residual: Long, modifier: Modifier, onClick: () -> Unit) {
    val c = MaterialTheme.colorScheme
    val main = logs.flatMap { it.bottles.entries }.maxByOrNull { it.key.gramsPerBottle * it.value }?.key
    val vine = sober && main == null
    val state = when { main != null -> "${main.label} 마심"; residual > 0 -> "알코올 남아 있던 날"; sober -> "안 마신 날"; else -> "" }
    val stem = if (c.background.luminance() > .5f) Color(0xFF3B9B58) else Color(0xFF58BE78)
    Box(
        modifier.height(62.dp).padding(vertical = 2.dp).clickable(remember { androidx.compose.foundation.interaction.MutableInteractionSource() }, null, enabled = !future, onClick = onClick)
            .clearAndSetSemantics { contentDescription = "${d.monthValue}월 ${d.dayOfMonth}일 $state"; selected = on },
    ) {
        Canvas(Modifier.fillMaxSize()) {
            val pad = 2.dp.toPx(); val round = CornerRadius(12.dp.toPx())
            val cell = RoundRect(pad, 0f, size.width - pad, size.height, round)
            val cx = size.width / 2
            if (on) drawRoundRect(c.surfaceVariant, Offset(pad, 0f), Size(size.width - pad * 2, size.height), round)
            if (residual > 0) clipPath(Path().apply { addRoundRect(cell) }) {
                if (!on) drawRect(amber.copy(alpha = .13f))
                val y = size.height * (1f - (residual / DAY.toFloat()).coerceIn(.08f, 1f))
                drawPath(Path().apply { moveTo(0f, size.height); lineTo(0f, y); for (i in 0..12) lineTo(size.width * i / 12f, y + 1.5.dp.toPx() * kotlin.math.sin(i * .9f)); lineTo(size.width, size.height); close() }, amber.copy(alpha = .42f))
            }
            if (main != null) drawBottle(main.look, cx, size.height - 4.dp.toPx(), 30.dp.toPx() / main.look.style.tall, shadow = false, body = .95f)
            if (vine) {
                val y = size.height - 13.dp.toPx(); val line = 2.dp.toPx(); val dip = 3.dp.toPx()
                if (before) drawPath(Path().apply { moveTo(0f, y); quadraticTo(cx / 2, y + dip, cx, y) }, stem, style = Stroke(line))
                if (after) drawPath(Path().apply { moveTo(cx, y); quadraticTo(cx * 1.5f, y - dip, size.width, y) }, stem, style = Stroke(line))
                val grow = .62f + .38f * (streak / 21f).coerceIn(0f, 1f)
                if (streak in bloomDays) {
                    val r = 3.6.dp.toPx(); val at = Offset(cx, y - 2.dp.toPx())
                    for (k in 0..4) { val a = k * 1.2566f - 1.57f; drawCircle(Color(0xFFF58FB0), r, at + Offset(kotlin.math.cos(a) * r * 1.25f, kotlin.math.sin(a) * r * 1.25f)) }
                    drawCircle(Color(0xFFFFD257), r * .85f, at)
                } else for (k in listOf(-1f, 1f)) rotate(k * -32f, Offset(cx, y)) {
                    val lw = 10.dp.toPx() * grow; val lh = 5.6.dp.toPx() * grow
                    drawPath(Path().apply { moveTo(cx, y); quadraticTo(cx + k * lw * .45f, y - lh, cx + k * lw, y); quadraticTo(cx + k * lw * .45f, y + lh * .8f, cx, y) }, if (k < 0) stem else lerp(stem, Color(0xFFB6E38A), .45f))
                }
            }
            if (on) drawRoundRect(c.primary, Offset(pad, 0f) + Offset(line(1), line(1)), Size(size.width - pad * 2 - line(2), size.height - line(2)), round, Stroke(2.dp.toPx()))
        }
        Text(
            "${d.dayOfMonth}", Modifier.align(Alignment.TopCenter).padding(top = 4.dp), style = if (today) MaterialTheme.typography.labelLarge else MaterialTheme.typography.bodyMedium,
            color = when { future -> c.onSurfaceVariant.copy(alpha = .45f); today -> c.primary; else -> c.onSurface },
        )
    }
}

private fun androidx.compose.ui.graphics.drawscope.DrawScope.line(n: Int) = n.dp.toPx()

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Legend() = FlowRow(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
    @Composable fun item(text: String, mark: @Composable () -> Unit) = Row(verticalAlignment = Alignment.CenterVertically) {
        mark(); Spacer(Modifier.width(6.dp)); Text(text, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
    item("안 마신 날은 덩굴이 이어져요") { Canvas(Modifier.size(18.dp, 10.dp)) { drawLine(Color(0xFF3B9B58), Offset(0f, center.y), Offset(size.width, center.y), 2.dp.toPx(), StrokeCap.Round); drawOval(Color(0xFF58B56C), Offset(size.width * .3f, 0f), Size(size.width * .42f, size.height * .6f)) } }
    item("술이 몸에 있던 시간만큼 차요") { Box(Modifier.size(12.dp).clip(RoundedCornerShape(4.dp)).background(amber.copy(alpha = .16f))) { Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth().height(7.dp).background(amber.copy(alpha = .6f))) } }
}

@Composable
private fun MonthSummary(month: YearMonth, byDay: Map<LocalDate, List<DrinkLog>>, since: LocalDate, today: LocalDate) {
    val days = (1..month.lengthOfMonth()).map(month::atDay).filter { it in since..today }
    val logs = days.flatMap { byDay[it].orEmpty() }
    val drank = days.count { it in byDay }
    Panel {
        Text("안 마신 날 ${days.size - drank}일, 마신 날 ${drank}일", style = MaterialTheme.typography.titleMedium)
        val mine = DrinkType.entries.associateWith { t -> logs.sumOf { it.myBottles(t) } }
        if (logs.isEmpty()) Muted("이 달에 기록한 술이 없어요.")
        else Row(Modifier.fillMaxWidth().padding(top = 12.dp).semantics(mergeDescendants = true) {}, horizontalArrangement = Arrangement.spacedBy(18.dp)) {
            mine.filterValues { it > 0 }.forEach { (t, n) ->
                Row(verticalAlignment = Alignment.CenterVertically) {
                    BottlePicture(t.look, Modifier.size(width = 26.dp, height = 44.dp))
                    Column(Modifier.padding(start = 6.dp)) {
                        Text("${n.short()}병", style = MaterialTheme.typography.titleLarge)
                        Text(t.label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        }
    }
}

@Composable
private fun DayDetail(day: LocalDate, logs: List<DrinkLog>, data: AppData, now: Long, onRemove: (Long) -> Unit) {
    var asking by remember(day) { mutableStateOf<Long?>(null) }
    Panel {
        Text("${day.monthValue}월 ${day.dayOfMonth}일", style = MaterialTheme.typography.titleLarge)
        Spacer(Modifier.height(6.dp))
        val left = residual(data, day, now)
        if (logs.isEmpty()) Muted(if (left > 0) "마시지 않았지만 전에 마신 술이 약 ${span(left)} 동안 몸에 남아 있었어요." else "마신 술이 없어요.")
        logs.forEach { l ->
            Spacer(Modifier.height(8.dp))
            Text(l.bottles.describe() + if (l.people > 1) " (${l.people}명이서)" else "", style = MaterialTheme.typography.titleMedium)
            Muted("마지막 잔 ${l.at.pattern("a h:mm")}, 내 몫의 알코올 ${Math.round(l.myGrams)}g")
            val a = Alcohol.clearAt(data.logs, data.profile, l.at, Alcohol.AVERAGE); val b = Alcohol.clearAt(data.logs, data.profile, l.at, Alcohol.SLOW)
            Muted("빠지는 데 ${hoursRange(a - l.at, b - l.at)}")
            Muted("완전히 빠지는 때 ${a.upToHour().pattern("M/d a h시")}에서 ${b.upToHour().pattern("M/d a h시")} 사이")
            if (asking == l.id) Row {
                TextButton({ onRemove(l.id) }) { Text("지우기", color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.labelLarge) }
                TextButton({ asking = null }) { Text("그대로 두기", style = MaterialTheme.typography.labelLarge) }
            } else TextButton({ asking = l.id }, contentPadding = PaddingValues(0.dp)) { Text("이 기록 지우기", style = MaterialTheme.typography.labelLarge) }
        }
    }
}
