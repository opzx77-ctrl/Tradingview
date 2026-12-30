package app.malgeum.ui

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.*
import app.malgeum.core.*

@Composable
fun HomeScreen(data: AppData, now: Long, elapsed: Long, scene: Scene, moving: Boolean, onFact: () -> Unit) {
    var preview by remember { mutableStateOf<Stage?>(null) }
    val reached = Stage.of(elapsed)
    val level = Alcohol.levelAt(data.logs, data.profile, now, Alcohol.SLOW)
    // 병 속 술이 다 빠지기 전에는 싹이 트지 않는다.
    val shown = preview?.scene ?: if (level > 0) scene.copy(growth = 0f) else scene
    val ink = shown.ink

    Box(Modifier.fillMaxSize()) {
        Landscape(
            shown, Modifier.fillMaxSize().semantics { contentDescription = "${(preview ?: reached).title} 풍경" },
            liquid = if (preview == null) (level / .15).toFloat().coerceIn(0f, 1f) else 0f,
            dizzy = if (preview == null) (level / .10).toFloat().coerceIn(0f, 1f) else 0f, moving = moving,
        )
        Column(Modifier.fillMaxWidth().statusBarsPadding().padding(horizontal = 24.dp, vertical = 14.dp)) {
            val p = preview
            if (p == null) {
                val days = elapsed / DAY
                Text("술 없이", style = MaterialTheme.typography.titleMedium, color = ink)
                Row(verticalAlignment = Alignment.Bottom) {
                    Text("$days", fontFamily = Sign, fontSize = 104.sp, lineHeight = 104.sp, color = ink)
                    Text("일", Modifier.padding(start = 6.dp, bottom = 14.dp), fontFamily = Sign, fontSize = 34.sp, color = ink)
                }
                Digits(elapsed, ink)
                Spacer(Modifier.height(14.dp))
                val next = reached.next
                Text(reached.title, style = MaterialTheme.typography.titleLarge, color = ink)
                if (next != null) {
                    Text("‘${next.title}’까지 ${span(next.afterMs - elapsed)}", style = MaterialTheme.typography.bodyMedium, color = ink)
                    Spacer(Modifier.height(8.dp))
                    Box(Modifier.width(168.dp).height(5.dp).clip(RoundedCornerShape(3.dp)).background(ink.copy(alpha = .25f))) {
                        Box(Modifier.fillMaxHeight().fillMaxWidth(Stage.progress(elapsed)).background(ink))
                    }
                }
            } else {
                Text(p.title, fontFamily = Sign, fontSize = 48.sp, lineHeight = 56.sp, color = ink)
                Text(p.note, style = MaterialTheme.typography.bodyLarge, color = ink)
            }
        }
        Column(Modifier.align(Alignment.BottomCenter).navigationBarsPadding().padding(bottom = 76.dp)) {
            if (preview == null) StatusCard(data, now, onFact)
            StageStrip(reached, preview) { preview = if (it == preview || (it == reached && preview == null)) null else if (it == reached) null else it }
        }
    }
}

/** 숫자마다 칸을 고정해서 초가 바뀔 때 흔들리지 않게 한다. */
@Composable
private fun Digits(elapsed: Long, ink: Color) {
    val s = elapsed / 1000
    val text = "%02d:%02d:%02d".format(s / 3600 % 24, s / 60 % 60, s % 60)
    Row(Modifier.clearAndSetSemantics { contentDescription = "${s / 3600 % 24}시간 ${s / 60 % 60}분" }) {
        text.forEach { ch ->
            Box(Modifier.width(if (ch == ':') 13.dp else 22.dp), contentAlignment = Alignment.Center) {
                Text("$ch", fontFamily = Sign, fontSize = 38.sp, lineHeight = 44.sp, color = ink, softWrap = false)
            }
        }
    }
}

@Composable
private fun StatusCard(data: AppData, now: Long, onFact: () -> Unit) {
    val fast = Alcohol.clearAt(data.logs, data.profile, now, Alcohol.AVERAGE)
    val slow = Alcohol.clearAt(data.logs, data.profile, now, Alcohol.SLOW)
    Row(
        Modifier.padding(horizontal = 16.dp).fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(Color(0xD9101C1E)).padding(start = 18.dp, end = 6.dp, top = 12.dp, bottom = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            when {
                fast > now -> {
                    Text("몸에 아직 술이 남아 있어요", style = MaterialTheme.typography.titleMedium, color = Color.White)
                    Text("다 빠지려면 ${hoursRange(fast - now, slow - now)}, 늦으면 ${slow.clock(now)}", style = MaterialTheme.typography.bodyMedium, color = Color(0xFFFFD48A))
                }
                slow > now -> {
                    Text("술이 거의 빠졌어요", style = MaterialTheme.typography.titleMedium, color = Color.White)
                    Text("분해가 느리면 ${slow.clock(now)}까지 남을 수 있어요", style = MaterialTheme.typography.bodyMedium, color = Color(0xFFFFD48A))
                }
                Streak.unknownDrink(data, now) -> {
                    Text("얼마나 마셨는지 알려 주세요", style = MaterialTheme.typography.titleMedium, color = Color.White)
                    Text("‘마신 술’에 기록하면 언제 다 빠지는지 계산해요", style = MaterialTheme.typography.bodyMedium, color = Color(0xFFFFD48A))
                }
                else -> {
                    val saved = (now - Streak.startOf(data)).coerceAtLeast(0) / DAY * data.profile.weeklySpend / 7
                    Text("몸속 알코올이 다 빠졌어요", style = MaterialTheme.typography.titleMedium, color = Color.White)
                    Text(if (saved > 0) "지금까지 아낀 술값 ${won(saved)}" else "이제 나무가 자랄 차례예요", style = MaterialTheme.typography.bodyMedium, color = Color(0xFF9BEBC2))
                }
            }
        }
        TextButton(onFact, Modifier.heightIn(min = 48.dp)) { Text("술의 진실", style = MaterialTheme.typography.labelLarge, color = Color.White, fontWeight = FontWeight.SemiBold) }
    }
}

/** 열린 풍경은 눌러서 다시 보고, 아직인 풍경은 며칠째에 열리는지만 보인다. */
@Composable
private fun StageStrip(reached: Stage, preview: Stage?, onPick: (Stage) -> Unit) {
    val scroll = rememberScrollState()
    val step = with(androidx.compose.ui.platform.LocalDensity.current) { 70.dp.roundToPx() }
    // 지금 풍경이 화면 밖에 숨지 않게 맞춰 둔다.
    LaunchedEffect(reached) { scroll.scrollTo((reached.ordinal - 2).coerceAtLeast(0) * step) }
    Row(Modifier.horizontalScroll(scroll).padding(horizontal = 16.dp, vertical = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Stage.entries.forEach { s ->
            val open = s <= reached
            val on = s == (preview ?: reached)
            Column(
                Modifier.width(62.dp).clip(RoundedCornerShape(12.dp)).background(if (on) Color.White else Color(0xCC101C1E))
                    .clickable(enabled = open, onClickLabel = "${s.title} 풍경 보기") { onPick(s) }.padding(5.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Box(Modifier.fillMaxWidth().height(34.dp).clip(RoundedCornerShape(8.dp)).background(Color(0xFF26363A))) {
                    if (open) { val c = s.scene; Box(Modifier.fillMaxSize().background(androidx.compose.ui.graphics.Brush.verticalGradient(listOf(c.skyTop, c.skyMid, c.skyLow, c.ground)))) }
                }
                Text(
                    if (s.afterHours == 0) "시작" else "${s.afterHours / 24}일", Modifier.padding(top = 3.dp),
                    style = MaterialTheme.typography.labelMedium, color = if (on) Color(0xFF10241F) else Color.White.copy(alpha = if (open) 1f else .75f),
                )
            }
        }
    }
}
