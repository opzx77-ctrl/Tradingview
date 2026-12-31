package app.malgeum.ui

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.*
import androidx.compose.ui.unit.*
import app.malgeum.R
import app.malgeum.core.*

@Composable
fun HomeScreen(data: AppData, now: Long, elapsed: Long, level: Double, moving: Boolean, onBottle: () -> Unit, onSettings: () -> Unit) {
    val scenery = LocalScenery.current
    var preview by remember { mutableStateOf<Stage?>(null) }
    val reached = Stage.of(elapsed)
    val p = preview
    val shown = p?.scene ?: scenery.scene
    val ink = shown.ink

    var panel by remember { mutableIntStateOf(0) }
    BoxWithConstraints(Modifier.fillMaxSize()) {
        // 병이 아래 판에 가려지지 않게, 판 위에 남는 높이에 풍경을 맞춘다. 좁으면 나무를 글자 옆으로 비킨다.
        val full = constraints.maxHeight.toFloat(); val free = full - panel
        val zoom = free / .748f / full
        val narrow = with(androidx.compose.ui.platform.LocalDensity.current) { free.toDp() } < 520.dp
        Landscape(
            shown, Modifier.fillMaxSize().semantics { contentDescription = "${(p ?: reached).title} 풍경, 새 ${scenery.birds}마리" }, scenery.bottle,
            liquid = if (p == null) scenery.liquid else 0f, dizzy = if (p == null) (level / .10).toFloat().coerceIn(0f, 1f) else 0f, birds = scenery.birds, moving = moving,
            crop = if (panel == 0) null else Crop(zoom, .5f / zoom, if (narrow) .20f else 0f),
        )
        Row(Modifier.fillMaxWidth().statusBarsPadding().padding(start = 24.dp, end = 12.dp, top = 12.dp)) {
            Column(Modifier.weight(1f)) {
                if (p == null) {
                    Text("술 없이", style = MaterialTheme.typography.titleMedium, color = ink)
                    Row(verticalAlignment = Alignment.Bottom) {
                        Text("${elapsed / DAY}", fontFamily = Sign, fontSize = 104.sp, lineHeight = 104.sp, color = ink)
                        Text("일", Modifier.padding(start = 6.dp, bottom = 14.dp), fontFamily = Sign, fontSize = 34.sp, color = ink)
                    }
                    Digits(elapsed, ink)
                    Spacer(Modifier.height(12.dp))
                    Text(reached.title, style = MaterialTheme.typography.titleLarge, color = ink)
                    reached.next?.let { next ->
                        Text("‘${next.title}’까지 ${span(next.afterMs - elapsed)}", style = MaterialTheme.typography.bodyMedium, color = ink)
                        Box(Modifier.padding(top = 8.dp).width(168.dp).height(5.dp).clip(RoundedCornerShape(3.dp)).background(ink.copy(alpha = .25f))) {
                            Box(Modifier.fillMaxHeight().fillMaxWidth(Stage.progress(elapsed)).background(ink))
                        }
                    }
                } else {
                    Text(p.title, Modifier.padding(top = 8.dp), fontFamily = Sign, fontSize = 46.sp, lineHeight = 54.sp, color = ink)
                    Text(p.note, style = MaterialTheme.typography.bodyLarge, color = ink)
                }
            }
            RoundButton(R.drawable.ic_bottle, "병 바꾸기", ink, onBottle)
            RoundButton(R.drawable.ic_settings, "설정", ink, onSettings)
        }
        Column(
            Modifier.align(Alignment.BottomCenter).fillMaxWidth().onSizeChanged { panel = it.height }.clip(RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)).background(shown.panel).navigationBarsPadding().padding(top = 16.dp, bottom = 76.dp),
        ) {
            Status(data, now, p)
            StageStrip(reached, p) { preview = if (it == reached || it == p) null else it }
        }
    }
}

@Composable
private fun RoundButton(icon: Int, label: String, ink: Color, onClick: () -> Unit) = Box(
    Modifier.size(50.dp).padding(3.dp).clip(CircleShape).background(ink.copy(alpha = .14f)).clickable(onClickLabel = label, onClick = onClick).semantics { contentDescription = label },
    contentAlignment = Alignment.Center,
) { Icon(painterResource(icon), null, Modifier.size(23.dp), ink) }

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
private fun Status(data: AppData, now: Long, preview: Stage?) {
    val fast = Alcohol.clearAt(data.logs, data.profile, now, Alcohol.AVERAGE)
    val slow = Alcohol.clearAt(data.logs, data.profile, now, Alcohol.SLOW)
    Column(Modifier.fillMaxWidth().padding(horizontal = 24.dp)) {
            when {
                preview != null -> {
                    Text("${preview.title}을 다시 보는 중", style = MaterialTheme.typography.titleMedium, color = Color.White)
                    Text("한 번 더 누르면 지금 풍경으로 돌아가요", style = MaterialTheme.typography.bodyMedium, color = Color.White.copy(alpha = .8f))
                }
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
}

/** 열린 풍경은 눌러서 다시 보고, 아직인 풍경은 며칠째에 열리는지만 보인다. */
@Composable
private fun StageStrip(reached: Stage, preview: Stage?, onPick: (Stage) -> Unit) {
    val scroll = rememberScrollState()
    val step = with(androidx.compose.ui.platform.LocalDensity.current) { 74.dp.roundToPx() }
    // 지금 풍경이 화면 밖에 숨지 않게 맞춰 둔다.
    LaunchedEffect(reached) { scroll.scrollTo((reached.ordinal - 2).coerceAtLeast(0) * step) }
    Row(Modifier.horizontalScroll(scroll).padding(start = 20.dp, end = 20.dp, top = 12.dp, bottom = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Stage.entries.forEach { s ->
            val open = s <= reached
            val on = s == (preview ?: reached)
            Column(
                Modifier.width(64.dp).clip(RoundedCornerShape(14.dp)).clickable(enabled = open, onClickLabel = "${s.title} 풍경 보기") { onPick(s) }.semantics { selected = on },
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Box(
                    Modifier.fillMaxWidth().height(60.dp).border(2.5.dp, if (on) Color.White else Color.Transparent, RoundedCornerShape(14.dp)).padding(4.dp).clip(RoundedCornerShape(10.dp)).background(Color.White.copy(alpha = .09f)),
                    contentAlignment = Alignment.Center,
                ) {
                    if (open) Landscape(s.scene, Modifier.fillMaxSize(), LocalScenery.current.bottle, moving = false, crop = Crop(2.2f, .56f))
                    else Icon(painterResource(R.drawable.ic_lock), "아직 잠김", Modifier.size(18.dp), Color.White.copy(alpha = .55f))
                }
                Text(if (s.afterHours == 0) "시작" else "${s.afterHours / 24}일", Modifier.padding(top = 3.dp, bottom = 2.dp), style = MaterialTheme.typography.labelMedium, color = Color.White.copy(alpha = if (open) 1f else .7f))
            }
        }
    }
}
