package app.malgeum.ui

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.*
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

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp)) {
        ScreenTitle("달력")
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
                        DayCell(d, byDay[d].orEmpty(), sober = d in since..today, future = d > today, on = d == day, residual = residual(data, d, now), Modifier.weight(1f)) { day = d }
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
        Spacer(Modifier.height(20.dp))
    }
}

/** 그날 몸에 알코올이 있던 시간. 아직 오지 않은 시간은 세지 않는다. */
private fun residual(data: AppData, d: LocalDate, now: Long): Long =
    Alcohol.residualMs(data.logs, data.profile, d.startMs(), minOf(d.plusDays(1).startMs(), now), Alcohol.SLOW)

@Composable
private fun DayCell(d: LocalDate, logs: List<DrinkLog>, sober: Boolean, future: Boolean, on: Boolean, residual: Long, modifier: Modifier, onClick: () -> Unit) {
    val c = MaterialTheme.colorScheme
    val main = logs.flatMap { it.bottles.entries }.maxByOrNull { it.key.gramsPerBottle * it.value }?.key
    val state = when { main != null -> "${main.label} 마심"; residual > 0 -> "알코올 남아 있던 날"; sober -> "안 마신 날"; else -> "" }
    Column(
        modifier.height(50.dp).padding(2.dp).clip(RoundedCornerShape(10.dp)).then(if (on) Modifier.border(2.dp, c.primary, RoundedCornerShape(10.dp)) else Modifier)
            .clickable(enabled = !future, onClick = onClick).clearAndSetSemantics { contentDescription = "${d.monthValue}월 ${d.dayOfMonth}일 $state"; selected = on },
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
    ) {
        Box(Modifier.size(27.dp).clip(CircleShape).background(main?.color ?: Color.Transparent), contentAlignment = Alignment.Center) {
            Text("${d.dayOfMonth}", style = MaterialTheme.typography.bodyMedium, color = when { main != null -> Color.White; future -> c.onSurfaceVariant.copy(alpha = .45f); else -> c.onSurface })
        }
        Spacer(Modifier.height(3.dp))
        when {
            residual > 0 -> Box(Modifier.width(20.dp).height(4.dp).clip(RoundedCornerShape(2.dp)).background(Color(0xFFE9A23B)))
            sober && main == null -> Sprout(Modifier.size(width = 14.dp, height = 7.dp))
            else -> Spacer(Modifier.height(4.dp))
        }
    }
}

@Composable
private fun Sprout(modifier: Modifier) = Canvas(modifier) {
    val leaf = Color(0xFF3FAE5A)
    drawOval(leaf, androidx.compose.ui.geometry.Offset(0f, 0f), androidx.compose.ui.geometry.Size(size.width * .48f, size.height * .75f))
    drawOval(leaf, androidx.compose.ui.geometry.Offset(size.width * .52f, 0f), androidx.compose.ui.geometry.Size(size.width * .48f, size.height * .75f))
    drawLine(leaf, androidx.compose.ui.geometry.Offset(size.width / 2, size.height * .4f), androidx.compose.ui.geometry.Offset(size.width / 2, size.height), size.width * .1f)
}

@Composable
private fun Legend() = Row(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
    @Composable fun item(text: String, mark: @Composable () -> Unit) = Row(verticalAlignment = Alignment.CenterVertically) {
        mark(); Spacer(Modifier.width(5.dp)); Text(text, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
    item("마신 날") { Box(Modifier.size(11.dp).clip(CircleShape).background(DrinkType.SOJU.color)) }
    item("알코올 잔존") { Box(Modifier.width(16.dp).height(4.dp).clip(RoundedCornerShape(2.dp)).background(Color(0xFFE9A23B))) }
    item("맑은 날") { Sprout(Modifier.size(14.dp, 7.dp)) }
}

@Composable
private fun MonthSummary(month: YearMonth, byDay: Map<LocalDate, List<DrinkLog>>, since: LocalDate, today: LocalDate) {
    val days = (1..month.lengthOfMonth()).map(month::atDay).filter { it in since..today }
    val logs = days.flatMap { byDay[it].orEmpty() }
    val drank = days.count { it in byDay }
    Panel {
        Text("안 마신 날 ${days.size - drank}일, 마신 날 ${drank}일", style = MaterialTheme.typography.titleMedium)
        val mine = DrinkType.entries.associateWith { t -> logs.sumOf { it.myBottles(t) } }
        Muted(if (logs.isEmpty()) "이 달에 기록한 술이 없어요." else "내가 마신 양: ${mine.describe()}")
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
