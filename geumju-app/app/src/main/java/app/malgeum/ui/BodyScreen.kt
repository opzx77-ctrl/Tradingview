package app.malgeum.ui

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.*
import androidx.compose.ui.unit.*
import app.malgeum.core.*

@Composable
fun BodyScreen(data: AppData, now: Long, elapsed: Long) {
    val fast = Alcohol.clearAt(data.logs, data.profile, now, Alcohol.AVERAGE)
    val slow = Alcohol.clearAt(data.logs, data.profile, now, Alcohol.SLOW)
    Page("내 몸") {
        Panel {
            Text("혈중알코올농도 추정", style = MaterialTheme.typography.titleMedium)
            val a = Alcohol.levelAt(data.logs, data.profile, now, Alcohol.AVERAGE); val b = Alcohol.levelAt(data.logs, data.profile, now, Alcohol.SLOW)
            val unknown = Streak.unknownDrink(data, now)
            Text(if (b <= 0) (if (unknown) "모름" else "0%") else if ("%.3f".format(a) == "%.3f".format(b)) "%.3f%%".format(b) else "%.3f~%.3f%%".format(a, b), fontFamily = Sign, fontSize = 40.sp, lineHeight = 50.sp)
            if (slow > now) {
                Muted("평균 속도면 ${if (fast > now) fast.clock(now) else "이미"}, 느리면 ${slow.clock(now)}에 다 빠져요.")
                Spacer(Modifier.height(14.dp))
                Curve(data, now, slow)
                Text("빨간 점선은 음주운전 단속 기준 0.03%", Modifier.padding(top = 6.dp), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            } else Muted(if (unknown) "마지막에 마신 술을 ‘마신 술’에 기록하면 계산해 드려요." else "기록한 술은 모두 분해됐어요.")
            Spacer(Modifier.height(12.dp))
            Text("성별과 몸무게로 낸 추정치예요. 운전해도 되는지 판단하는 데 쓰지 마세요.", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.error)
        }
        Spacer(Modifier.height(12.dp))
        Panel {
            val days = elapsed / DAY
            Text("이번 금주로 얻은 것", style = MaterialTheme.typography.titleLarge)
            Spacer(Modifier.height(10.dp))
            Line("아낀 술값", won(days * data.profile.weeklySpend / 7))
            Line("이번 금주", span(elapsed))
            Line("가장 길었던 기록", span(Streak.longest(data, now)))
        }
        Spacer(Modifier.height(12.dp))
        Panel {
            Text("몸이 회복되는 순서", style = MaterialTheme.typography.titleLarge)
            Muted("사람마다 차이가 큰 일반적인 흐름이에요.")
            Spacer(Modifier.height(12.dp))
            val stem = MaterialTheme.colorScheme.primary; val dry = MaterialTheme.colorScheme.outline
            RECOVERY.forEachIndexed { i, r ->
                val done = elapsed >= r.afterHours * HOUR
                Row(Modifier.height(IntrinsicSize.Min)) {
                    // 지나온 날만큼 줄기가 자라고 잎이 난다.
                    Canvas(Modifier.width(26.dp).fillMaxHeight()) {
                        val x = size.width / 2; val y = 11.dp.toPx(); val r1 = 4.5.dp.toPx()
                        val grown = RECOVERY.getOrNull(i + 1)?.let { elapsed >= it.afterHours * HOUR } ?: false
                        if (i < RECOVERY.lastIndex) drawLine(if (grown) stem else dry, Offset(x, y), Offset(x, size.height + y), 2.dp.toPx())
                        if (done) for (s in listOf(-1f, 1f)) drawOval(stem, Offset(if (s < 0) x - r1 * 2.6f else x + r1 * .2f, y - r1 * (if (s < 0) .3f else 1.3f)), androidx.compose.ui.geometry.Size(r1 * 2.4f, r1 * 1.5f))
                        else { drawCircle(Color.White, r1, Offset(x, y)); drawCircle(dry, r1, Offset(x, y), style = Stroke(2.dp.toPx())) }
                    }
                    Column(Modifier.padding(start = 12.dp, bottom = 16.dp).weight(1f)) {
                        Text(r.label + if (done) " 지남" else "", style = MaterialTheme.typography.titleMedium, color = if (done) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface)
                        Text(r.text, style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }
        }
    }
}

@Composable
private fun Line(label: String, value: String) = Row(Modifier.fillMaxWidth().padding(vertical = 5.dp), Arrangement.SpaceBetween, Alignment.CenterVertically) {
    Text(label, style = MaterialTheme.typography.bodyLarge); Text(value, style = MaterialTheme.typography.titleLarge)
}

/** 느린 사람 기준과 평균 기준의 두 선 사이를 칠해서 범위를 보여준다. */
@Composable
private fun Curve(data: AppData, now: Long, end: Long) {
    val c = MaterialTheme.colorScheme
    val from = Alcohol.intervals(data.logs, data.profile, Alcohol.SLOW).last().first - HOUR
    val to = end + HOUR
    val m = rememberTextMeasurer()
    val minute = now / 60_000
    val points = remember(data, minute) { (0..160).map { i -> (from + (to - from) * i / 160).let { t -> Triple(t, Alcohol.levelAt(data.logs, data.profile, t, Alcohol.AVERAGE), Alcohol.levelAt(data.logs, data.profile, t, Alcohol.SLOW)) } } }
    val top = maxOf(.04, points.maxOf { it.third } * 1.28)
    val small = TextStyle(fontFamily = Body, fontSize = 12.sp, color = c.onSurfaceVariant)
    Canvas(Modifier.fillMaxWidth().height(190.dp).semantics { contentDescription = "시간에 따라 알코올이 빠지는 그래프" }) {
        val h = size.height - 24.dp.toPx()
        fun x(t: Long) = (t - from).toFloat() / (to - from) * size.width
        fun y(v: Double) = h - (v / top * h).toFloat()
        val area = Path().apply {
            points.forEachIndexed { i, p -> if (i == 0) moveTo(x(p.first), y(p.third)) else lineTo(x(p.first), y(p.third)) }
            points.asReversed().forEach { lineTo(x(it.first), y(it.second)) }; close()
        }
        fun line(slowLine: Boolean) = Path().apply { points.forEachIndexed { i, p -> val v = if (slowLine) p.third else p.second; if (i == 0) moveTo(x(p.first), y(v)) else lineTo(x(p.first), y(v)) } }
        fun under(slowLine: Boolean) = Path().apply { addPath(line(slowLine)); lineTo(size.width, h); lineTo(0f, h); close() }
        // 확실히 남아 있는 만큼은 진하게, 느린 사람에게만 남는 만큼은 옅게 술을 채운다.
        drawPath(area, c.tertiary.copy(alpha = .20f))
        drawPath(under(false), Brush.verticalGradient(listOf(c.tertiary.copy(alpha = .62f), c.tertiary.copy(alpha = .26f)), 0f, h))
        drawPath(line(true), c.tertiary, style = Stroke(2.5.dp.toPx(), join = StrokeJoin.Round, cap = StrokeCap.Round))
        drawLine(c.outline, Offset(0f, h), Offset(size.width, h), 1.dp.toPx())
        // 단속 기준
        drawLine(c.error, Offset(0f, y(.03)), Offset(size.width, y(.03)), 1.5.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(6.dp.toPx(), 5.dp.toPx())))
        drawLine(c.onSurface, Offset(x(now), 20.dp.toPx()), Offset(x(now), h), 1.5.dp.toPx())
        for (v in listOf(points.minBy { kotlin.math.abs(it.first - now) })) for (q in setOf(v.second, v.third)) if (q > 0) { drawCircle(c.surface, 6.dp.toPx(), Offset(x(now), y(q))); drawCircle(c.tertiary, 4.dp.toPx(), Offset(x(now), y(q))) }
        val label = m.measure("지금", small.copy(color = c.surface, fontWeight = androidx.compose.ui.text.font.FontWeight.SemiBold))
        val lw = label.size.width + 16.dp.toPx(); val lx = (x(now) - lw / 2).coerceIn(0f, size.width - lw)
        drawRoundRect(c.onSurface, Offset(lx, 0f), androidx.compose.ui.geometry.Size(lw, 22.dp.toPx()), androidx.compose.ui.geometry.CornerRadius(11.dp.toPx()))
        drawText(label, topLeft = Offset(lx + 8.dp.toPx(), 11.dp.toPx() - label.size.height / 2))
        val e = m.measure(end.upToHour().pattern("a h시"), small)
        drawText(e, topLeft = Offset((x(end) - e.size.width / 2).coerceAtMost(size.width - e.size.width), h + 5.dp.toPx()))
    }
}
