package app.malgeum.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.*
import androidx.compose.ui.draw.*
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.*
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.*
import androidx.compose.ui.unit.*
import app.malgeum.R
import app.malgeum.core.Lesson

@Composable
fun LearnScreen(learned: Set<String>, onOpen: (Lesson) -> Unit) = Page("공부") {
    val done = Lesson.entries.count { it.id in learned }
    Panel {
        Text("술은 몸 어디를 지나갈까요", style = MaterialTheme.typography.titleLarge)
        Muted("궁금한 곳을 눌러 보세요. 배운 곳은 제 색을 찾아요.")
        Spacer(Modifier.height(8.dp))
        BodyMap(learned, onOpen)
    }
    Spacer(Modifier.height(12.dp))
    Panel {
        Text("생활 속 술 이야기", style = MaterialTheme.typography.titleLarge)
        Lesson.entries.filter { !it.organ }.forEachIndexed { i, l ->
            if (i > 0) HorizontalDivider(color = MaterialTheme.colorScheme.surfaceVariant)
            Row(Modifier.fillMaxWidth().clickable { onOpen(l) }.padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                LessonPicture(l, Modifier.size(50.dp))
                Column(Modifier.weight(1f).padding(horizontal = 14.dp)) {
                    Text(l.title, style = MaterialTheme.typography.titleMedium)
                    Muted(l.place)
                }
                if (l.id in learned) DoneMark() else Icon(painterResource(R.drawable.ic_right), null, Modifier.size(20.dp), MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
    Spacer(Modifier.height(12.dp))
    Muted(if (done == Lesson.entries.size) "13가지를 다 배웠어요. 새 13마리가 모두 풍경에 살고 있어요." else "하나를 배울 때마다 풍경에 새가 한 마리 날아와요. 지금 ${done}마리.", Modifier.padding(horizontal = 6.dp))
}

@Composable
private fun DoneMark() = Icon(painterResource(R.drawable.ic_check), "배움", Modifier.size(24.dp), MaterialTheme.colorScheme.primary)

/** 그림 안 장기의 자리: 몸 그림을 가로 100, 세로 140으로 본 좌표와 크기 */
private class Spot(val lesson: Lesson, val x: Float, val y: Float, val s: Float, val left: Boolean, val labelY: Float)

private val spots = listOf(
    Spot(Lesson.BRAIN, 50f, 9.5f, 16f, true, .06f), Spot(Lesson.THROAT, 50f, 35.5f, 16f, true, .27f),
    Spot(Lesson.LIVER, 43f, 72f, 23f, true, .52f), Spot(Lesson.GUT, 50f, 100f, 27f, true, .77f),
    Spot(Lesson.FACE, 50f, 22f, 0f, false, .13f), Spot(Lesson.HEART, 55f, 56f, 17f, false, .39f), Spot(Lesson.STOMACH, 58f, 78f, 19f, false, .64f),
)

@Composable
private fun BodyMap(learned: Set<String>, onOpen: (Lesson) -> Unit) {
    val skin = MaterialTheme.colorScheme.surfaceVariant; val asleep = lerp(skin, MaterialTheme.colorScheme.onSurfaceVariant, .38f); val lineColor = MaterialTheme.colorScheme.outline
    BoxWithConstraints(Modifier.fillMaxWidth().height(400.dp)) {
        val h = maxHeight
        val measurer = androidx.compose.ui.text.rememberTextMeasurer(); val labelStyle = MaterialTheme.typography.labelLarge
        Canvas(Modifier.fillMaxSize()) {
            val u = size.height / 140f
            fun at(x: Float, y: Float) = Offset(size.width / 2 + (x - 50) * u, y * u)
            // 몸
            val body = Path().apply {
                fun m(x: Float, y: Float) = at(x, y).let { moveTo(it.x, it.y) }
                fun b(a: Float, b: Float, c: Float, d: Float, x: Float, y: Float) { val p = at(a, b); val q = at(c, d); val r = at(x, y); cubicTo(p.x, p.y, q.x, q.y, r.x, r.y) }
                m(44f, 30f); b(44f, 40f, 40f, 42f, 30f, 44f); b(18f, 46f, 16f, 54f, 15f, 64f); b(13f, 84f, 10f, 100f, 9f, 118f); b(9f, 126f, 17f, 126f, 18f, 118f); b(20f, 104f, 23f, 90f, 26f, 76f)
                b(28f, 90f, 26f, 104f, 25f, 120f); b(24f, 128f, 24f, 134f, 24f, 140f); b(40f, 140f, 60f, 140f, 76f, 140f); b(76f, 134f, 76f, 128f, 75f, 120f); b(74f, 104f, 72f, 90f, 74f, 76f)
                b(77f, 90f, 80f, 104f, 82f, 118f); b(83f, 126f, 91f, 126f, 91f, 118f); b(90f, 100f, 87f, 84f, 85f, 64f); b(84f, 54f, 82f, 46f, 70f, 44f); b(60f, 42f, 56f, 40f, 56f, 30f); close()
            }
            drawPath(body, skin); drawOval(skin, at(37f, 1f), Size(26f * u, 34f * u))
            for (s in spots) {
                val on = s.lesson.id in learned
                val c = at(s.x, s.y)
                val label = measurer.measure(s.lesson.place, labelStyle).size.width + 25.dp.toPx()
                val lx = if (s.left) label else size.width - label
                val ly = size.height * s.labelY + 19.dp.toPx()
                val target = when (s.lesson) { Lesson.FACE -> at(59.5f, 25f); else -> c }
                drawPath(Path().apply { moveTo(lx, ly); lineTo((lx + target.x) / 2, ly); lineTo(target.x, target.y) }, lineColor, style = Stroke(1.2.dp.toPx()))
                if (s.lesson == Lesson.FACE) for (dx in listOf(-1f, 1f)) {
                    // 감은 눈과 볼
                    drawArc(lineColor, 20f, 140f, false, at(50f + dx * 5.2f - 1.8f, 19.2f), Size(3.6f * u, 2.6f * u), style = Stroke(.8f * u, cap = StrokeCap.Round))
                    drawOval(if (on) s.lesson.color.copy(alpha = .75f) else asleep.copy(alpha = .55f), at(50f + dx * 8f - 2f, 23.6f), Size(4f * u, 2.8f * u))
                }
                else lessonArt(s.lesson, c, s.s * u, if (on) s.lesson.color else asleep)
            }
        }
        spots.forEach { s ->
            val on = s.lesson.id in learned
            val c = MaterialTheme.colorScheme
            Row(
                Modifier.align(if (s.left) Alignment.TopStart else Alignment.TopEnd).offset(y = h * s.labelY).heightIn(min = 40.dp)
                    .clip(RoundedCornerShape(12.dp)).background(if (on) c.primary else c.surface).border(1.5.dp, if (on) c.primary else c.outline, RoundedCornerShape(12.dp))
                    .clickable { onOpen(s.lesson) }.padding(horizontal = 11.dp, vertical = 9.dp).semantics(mergeDescendants = true) { if (on) stateDescription = "배움" },
                verticalAlignment = Alignment.CenterVertically,
            ) { Text(s.lesson.place, style = MaterialTheme.typography.labelLarge, color = if (on) c.onPrimary else c.onSurface, softWrap = false) }
        }
    }
}

/** 둥근 잔 속 그림. [level]만큼 술에 잠긴다. */
@Composable
private fun Soaking(lesson: Lesson, level: Float, modifier: Modifier) = Canvas(modifier.clip(CircleShape)) {
    val w = size.width; val drink = Color(0xFFE9A23B)
    fun wave(shift: Float) = Path().apply {
        val y = size.height * (1f - level)
        moveTo(0f, size.height); lineTo(0f, y)
        for (i in 0..24) { val f = i / 24f; lineTo(f * w, y + w * .016f * kotlin.math.sin(f * 9f + shift + level * 12f)) }
        lineTo(w, size.height); close()
    }
    drawRect(Color.White.copy(alpha = .72f))
    if (level > .01f) { drawPath(wave(0f), drink.copy(alpha = .30f)); drawPath(wave(2.2f), drink.copy(alpha = .30f)) }
    lessonArt(lesson, center, w * .62f, lesson.color)
    if (level > .01f) {
        drawPath(wave(0f), drink.copy(alpha = .26f))
        for (i in 0 until 9) {
            val f = (i * .37f + .13f) % 1f; val up = (i * .61f + level * 1.3f) % 1f
            drawCircle(Color.White.copy(alpha = .55f), w * (.008f + .009f * (i % 3)), Offset(w * (.14f + .72f * f), size.height * (1f - level * up * .9f)), style = if (i % 2 == 0) Fill else Stroke(w * .005f))
        }
    }
    // 잔의 윤기와 테
    drawArc(Color.White.copy(alpha = .8f), 200f, 42f, false, Offset(w * .06f, w * .06f), Size(w * .88f, w * .88f), style = Stroke(w * .022f, cap = StrokeCap.Round))
    drawCircle(lerp(lesson.color, Color.White, .35f), w / 2 - w * .008f, style = Stroke(w * .016f))
}

/** 카드 세 장을 넘겨 보고 문제를 하나 푼다. */
@Composable
fun LessonScreen(lesson: Lesson, alreadyDone: Boolean, onDone: () -> Unit, onClose: () -> Unit) {
    var step by rememberSaveable(lesson) { mutableIntStateOf(0) }
    var picked by rememberSaveable(lesson) { mutableIntStateOf(-1) }
    val last = lesson.cards.size
    val solved = picked == lesson.quiz.answer
    BackHandler { if (step in 1..last) step-- else onClose() }
    val back = lerp(lesson.color, Color.White, .80f); val ink = Color(0xFF1C1B22); val accent = lerp(lesson.color, Color.Black, .38f)

    Column(Modifier.fillMaxSize().background(back).statusBarsPadding().navigationBarsPadding()) {
        Row(Modifier.padding(start = 20.dp, end = 8.dp, top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            Row(Modifier.weight(1f).semantics(mergeDescendants = true) { contentDescription = "${last + 1}단계 중 ${minOf(step, last) + 1}" }, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                for (i in 0..last) Box(Modifier.weight(1f).height(5.dp).clip(CircleShape).background(if (i <= step) accent else accent.copy(alpha = .2f)))
            }
            IconButton(onClose) { Icon(painterResource(R.drawable.ic_close), "닫기", tint = ink) }
        }
        BoxWithConstraints(Modifier.weight(1f)) {
            val room = maxHeight
            Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 24.dp)) {
                // 장을 넘길수록 술이 차오르고, 문제를 맞히면 빠진다.
                val disc by animateDpAsState(if (step < last) (room * .44f).coerceIn(150.dp, 330.dp) else 128.dp, tween(450), label = "disc")
                val level by animateFloatAsState(if (solved) 0f else if (step < last) listOf(.22f, .46f, .68f)[minOf(step, 2)] else .78f, tween(if (solved) 1400 else 900), label = "level")
                Box(Modifier.fillMaxWidth().padding(top = 18.dp, bottom = 20.dp), contentAlignment = Alignment.Center) { Soaking(lesson, level, Modifier.size(disc)) }
                AnimatedContent(step, transitionSpec = { (fadeIn(tween(260, 120)) + slideInHorizontally(tween(320)) { it / 10 * if (targetState > initialState) 1 else -1 }) togetherWith fadeOut(tween(120)) }, label = "card") { s ->
                    Column(Modifier.fillMaxWidth()) {
                        if (s < last) {
                            val card = lesson.cards[s]
                            Text("${lesson.place}: ${lesson.title}", style = MaterialTheme.typography.labelLarge, color = accent)
                            Text(card.title, Modifier.padding(top = 8.dp, bottom = 12.dp).semantics { heading() }, fontFamily = Sign, fontSize = 31.sp, lineHeight = 40.sp, color = ink)
                            Text(card.body, style = MaterialTheme.typography.bodyLarge.copy(fontSize = 18.sp, lineHeight = 30.sp), color = ink)
                        } else {
                            Text(lesson.quiz.question, Modifier.padding(bottom = 18.dp).semantics { heading() }, fontFamily = Sign, fontSize = 27.sp, lineHeight = 36.sp, color = ink)
                            lesson.quiz.options.forEachIndexed { i, o ->
                                val right = solved && i == picked; val wrong = i == picked && !solved
                                Row(
                                    Modifier.fillMaxWidth().padding(bottom = 10.dp).heightIn(min = 60.dp).clip(RoundedCornerShape(18.dp))
                                        .background(if (right) Color(0xFF0E6B4C) else Color.White).border(2.dp, if (wrong) Color(0xFFB3361E) else Color.Transparent, RoundedCornerShape(18.dp))
                                        .clickable(enabled = !solved) { picked = i }.padding(horizontal = 18.dp, vertical = 14.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Text(o, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium, color = if (right) Color.White else ink)
                                    if (right) Icon(painterResource(R.drawable.ic_check), "정답", tint = Color.White)
                                    if (wrong) Icon(painterResource(R.drawable.ic_close), "오답", Modifier.size(20.dp), Color(0xFFB3361E))
                                }
                            }
                            if (picked >= 0) Column(Modifier.padding(top = 8.dp).semantics { liveRegion = LiveRegionMode.Polite }) {
                                Text(if (solved) "맞아요!" else "아쉬워요. 다시 골라 보세요.", fontFamily = Sign, fontSize = 23.sp, color = if (solved) Color(0xFF0E6B4C) else Color(0xFFB3361E))
                                if (solved) Text(lesson.quiz.why, Modifier.padding(top = 6.dp), style = MaterialTheme.typography.bodyLarge, color = ink)
                            }
                        }
                        Text("출처: ${lesson.source}", Modifier.padding(top = 16.dp, bottom = 18.dp), style = MaterialTheme.typography.labelMedium, color = ink.copy(alpha = .72f))
                    }
                }
            }
        }
        val can = step < last || solved
        Button(
            { if (step < last) step++ else { onDone(); onClose() } }, Modifier.padding(horizontal = 24.dp, vertical = 14.dp).fillMaxWidth().heightIn(min = 56.dp), enabled = can,
            shape = RoundedCornerShape(16.dp), colors = ButtonDefaults.buttonColors(accent, Color.White, accent.copy(alpha = .22f), ink.copy(alpha = .7f)),
        ) { Text(when { step < last - 1 -> "다음"; step == last - 1 -> "문제 풀기"; !solved -> "답을 골라 주세요"; alreadyDone -> "마치기"; else -> "마치고 새 부르기" }, style = MaterialTheme.typography.labelLarge) }
    }
}
