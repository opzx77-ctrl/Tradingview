package app.malgeum.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.*
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.*
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.*
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.*
import androidx.compose.ui.unit.dp
import app.malgeum.R
import app.malgeum.core.*
import kotlinx.coroutines.delay

enum class Tab(val label: String, val icon: Int) {
    VIEW("풍경", R.drawable.ic_view), DAYS("달력", R.drawable.ic_calendar),
    LOG("마신 술", R.drawable.ic_camera), BODY("내 몸", R.drawable.ic_body), LEARN("공부", R.drawable.ic_book)
}

private const val SETTINGS = "settings"
private const val BOTTLE = "bottle"
private const val PRIVACY = "privacy"
private const val LICENSES = "licenses"

@Composable
fun App(
    data: AppData, fact: Lesson?,
    onProfile: (Profile) -> Unit, onAdd: (DrinkLog) -> Unit, onRemove: (Long) -> Unit, onLearn: (Lesson) -> Unit,
    onNextFact: () -> Unit, onCloseFact: () -> Unit, onSeen: (Stage) -> Unit = {}, onErase: () -> Unit = {},
    clock: () -> Long = System::currentTimeMillis, firstTab: Tab = Tab.VIEW, firstOver: String? = null, moving: Boolean = true,
) {
    var now by remember { mutableLongStateOf(clock()) }
    if (moving) LaunchedEffect(Unit) { while (true) { now = clock(); delay(1000 - now % 1000) } }
    var tab by rememberSaveable { mutableStateOf(firstTab) }
    /** 탭 위에 덮는 화면: 설정, 병 고르기, 또는 공부의 id */
    var over by rememberSaveable { mutableStateOf(firstOver) }

    if (!data.profile.onboarded) {
        StatusBarInk(light = true)
        Onboarding(now, moving) { onProfile(it) }
        return
    }
    val elapsed = (now - Streak.startOf(data)).coerceAtLeast(0)
    val level = Alcohol.levelAt(data.logs, data.profile, now, Alcohol.SLOW)
    val scene = remember(elapsed / 60_000, level > 0) {
        // 병 속 술이 다 빠지기 전에는 싹이 트지 않는다.
        sceneFor(elapsed).let { if (level > 0) it.copy(growth = 0f) else it }
    }
    val birds = data.learned.size
    val liquid = (level / .15).toFloat().coerceIn(0f, 1f)
    BackHandler(tab != Tab.VIEW && fact == null && over == null) { tab = Tab.VIEW }
    BackHandler(over != null) { over = if (over == PRIVACY || over == LICENSES) SETTINGS else null }

    // 새 풍경이 열렸는지. 처음 켰거나 다시 시작했을 때는 조용히 맞춰 둔다.
    val reached = Stage.of(elapsed)
    val opening = data.seen in 0 until reached.ordinal && over == null && tab == Tab.VIEW
    LaunchedEffect(reached, data.seen) { if (data.seen < 0 || data.seen > reached.ordinal) onSeen(reached) }
    /** 이미 내려앉은 새의 수. 늘어난 새는 날아와 앉는다. */
    var landed by rememberSaveable { mutableIntStateOf(birds) }
    val arrive = remember { Animatable(1f) }
    LaunchedEffect(birds, tab, over, fact) {
        if (birds <= landed) landed = birds
        else if (tab == Tab.VIEW && over == null && fact == null) {
            if (moving) { arrive.snapTo(0f); arrive.animateTo(1f, tween(2200, easing = EaseOutCubic)) }
            landed = birds
        }
    }

    CompositionLocalProvider(LocalScenery provides Scenery(scene, data.profile.bottle, liquid, birds)) {
        val lesson = Lesson.byId(over)
        SceneTint(scene) {
        Box(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
            when {
                lesson != null -> {
                    StatusBarInk(light = false)
                    LessonScreen(lesson, lesson.id in data.learned, onDone = { if (lesson.id !in data.learned) tab = Tab.VIEW; onLearn(lesson) }, onClose = { over = null })
                }
                over == BOTTLE -> {
                    StatusBarInk(light = inkOn(scene.skyMid) == Color.White)
                    BottleScreen(data.profile.bottle, scene, birds, liquid, moving, { onProfile(data.profile.copy(bottle = it)) }) { over = null }
                }
                over == SETTINGS -> Box(Modifier.navigationBarsPadding()) { SettingsScreen(data.profile, { over = null }, { over = PRIVACY }, { over = LICENSES }, { over = null; tab = Tab.VIEW; onErase() }, onProfile) }
                over == PRIVACY -> Box(Modifier.navigationBarsPadding()) { TextScreen("개인정보 처리방침", "privacy.txt") { over = SETTINGS } }
                over == LICENSES -> Box(Modifier.navigationBarsPadding()) { TextScreen("오픈소스 라이선스", "licenses.txt") { over = SETTINGS } }
                else -> {
                    if (tab == Tab.VIEW) {
                        StatusBarInk(light = scene.ink == Color.White || fact != null)
                        HomeScreen(data, now, elapsed, level, moving, arrive.value, onBottle = { over = BOTTLE }, onSettings = { over = SETTINGS })
                    } else Box(Modifier.fillMaxSize().navigationBarsPadding().padding(bottom = 76.dp).imePadding()) {
                        // 탭마다 스크롤 위치를 따로 둔다.
                        key(tab) {
                            when (tab) {
                                Tab.DAYS -> DaysScreen(data, now, onRemove)
                                Tab.LOG -> LogScreen(data, now) { onAdd(it); tab = Tab.VIEW }
                                Tab.BODY -> BodyScreen(data, now, elapsed)
                                else -> LearnScreen(data.learned) { over = it.id }
                            }
                        }
                    }
                    NavBar(tab, scene, Modifier.align(Alignment.BottomCenter)) { tab = it }
                    if (opening) StageOpening(Stage.entries[data.seen], reached, moving) { onSeen(reached) }
                    else if (fact != null) FactCard(fact, onNextFact, onStudy = { onCloseFact(); over = fact.id }, onClose = onCloseFact)
                }
            }
        }
        }
    }
}

@Composable
private fun NavBar(current: Tab, scene: Scene, modifier: Modifier, onPick: (Tab) -> Unit) {
    val onView = current == Tab.VIEW
    val back = if (onView) scene.panel else MaterialTheme.colorScheme.surface
    val ink = if (onView) Color.White else MaterialTheme.colorScheme.onSurfaceVariant
    Row(
        modifier.fillMaxWidth().background(back).navigationBarsPadding().height(76.dp).selectableGroup(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Tab.entries.forEach { t ->
            val on = t == current
            val tint = when { t == Tab.LOG -> if (onView) Color.White else MaterialTheme.colorScheme.onPrimary; on && !onView -> MaterialTheme.colorScheme.primary; on -> Color(0xFFFFD98A); else -> ink.copy(alpha = .82f) }
            Column(
                Modifier.weight(1f).fillMaxHeight().clickable(role = Role.Tab) { onPick(t) }.semantics { selected = on },
                horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
            ) {
                if (t == Tab.LOG) Box(
                    Modifier.size(width = 56.dp, height = 36.dp).clip(RoundedCornerShape(18.dp)).background(if (onView) Color(0xFF0E8A5F) else MaterialTheme.colorScheme.primary),
                    contentAlignment = Alignment.Center,
                ) { Icon(painterResource(t.icon), null, Modifier.size(24.dp), tint) }
                else Box(Modifier.height(36.dp), contentAlignment = Alignment.Center) { Icon(painterResource(t.icon), null, Modifier.size(26.dp), tint) }
                Spacer(Modifier.height(3.dp))
                Text(t.label, style = MaterialTheme.typography.labelMedium, color = if (t == Tab.LOG) ink else tint)
            }
        }
    }
}

/** 앱을 열 때 보여주는 이야기 한 장 */
@Composable
private fun FactCard(lesson: Lesson, onNext: () -> Unit, onStudy: () -> Unit, onClose: () -> Unit) {
    BackHandler(onBack = onClose)
    val quiet = remember { androidx.compose.foundation.interaction.MutableInteractionSource() }
    Box(Modifier.fillMaxSize().background(Color(0xA6070D12)).clickable(quiet, null, onClick = onClose), contentAlignment = Alignment.BottomCenter) {
        Column(Modifier.padding(14.dp).navigationBarsPadding().widthIn(max = 520.dp).fillMaxWidth().clip(RoundedCornerShape(30.dp)).background(MaterialTheme.colorScheme.surface).clickable(quiet, null) {}) {
            Box(Modifier.fillMaxWidth().height(158.dp).background(lerp(lesson.color, Color.White, .72f)), contentAlignment = Alignment.Center) {
                Box(Modifier.size(136.dp).clip(CircleShape).background(Color.White.copy(alpha = .55f)))
                LessonPicture(lesson, Modifier.size(104.dp))
            }
            Column(Modifier.padding(start = 24.dp, end = 24.dp, top = 20.dp, bottom = 14.dp)) {
                val card = lesson.cards[0]
                Text(card.title, style = MaterialTheme.typography.headlineMedium)
                Text(card.body, Modifier.padding(top = 8.dp), style = MaterialTheme.typography.bodyLarge)
                Text("출처: ${lesson.source}", Modifier.padding(top = 8.dp, bottom = 18.dp), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                BigButton("오늘도 안 마실게요", onClick = onClose)
                Row(Modifier.fillMaxWidth(), Arrangement.SpaceEvenly) {
                    TextButton(onStudy, Modifier.heightIn(min = 48.dp)) { Text("이어서 공부하기", style = MaterialTheme.typography.labelLarge) }
                    TextButton(onNext, Modifier.heightIn(min = 48.dp)) { Text("다른 이야기", style = MaterialTheme.typography.labelLarge) }
                }
            }
        }
    }
}
