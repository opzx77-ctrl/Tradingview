package app.malgeum.ui

import androidx.activity.compose.BackHandler
import androidx.activity.compose.LocalActivity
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
import androidx.core.view.WindowCompat
import app.malgeum.R
import app.malgeum.core.*
import kotlinx.coroutines.delay

enum class Tab(val label: String, val icon: Int) {
    VIEW("풍경", R.drawable.ic_view), DAYS("달력", R.drawable.ic_calendar),
    LOG("마신 술", R.drawable.ic_camera), BODY("내 몸", R.drawable.ic_body), SETTINGS("설정", R.drawable.ic_settings)
}

@Composable
fun App(
    data: AppData, fact: Fact?,
    onProfile: (Profile) -> Unit, onAdd: (DrinkLog) -> Unit, onRemove: (Long) -> Unit,
    onNextFact: () -> Unit, onCloseFact: () -> Unit,
    clock: () -> Long = System::currentTimeMillis, firstTab: Tab = Tab.VIEW, moving: Boolean = true,
) {
    var now by remember { mutableLongStateOf(clock()) }
    if (moving) LaunchedEffect(Unit) { while (true) { now = clock(); delay(1000 - now % 1000) } }
    var tab by rememberSaveable { mutableStateOf(firstTab) }

    if (!data.profile.onboarded) {
        StatusBar(lightText = true)
        Onboarding(now, moving) { onProfile(it) }
        return
    }
    BackHandler(tab != Tab.VIEW && fact == null) { tab = Tab.VIEW }

    val elapsed = (now - Streak.startOf(data)).coerceAtLeast(0)
    val scene = remember(elapsed / 60_000) { sceneFor(elapsed) }
    val background = MaterialTheme.colorScheme.background
    StatusBar(lightText = if (tab == Tab.VIEW) scene.ink == Color.White || fact != null else background.luminance() < .5f)

    Box(Modifier.fillMaxSize().background(background)) {
        if (tab == Tab.VIEW) HomeScreen(data, now, elapsed, scene, moving, onFact = onNextFact)
        else Column(Modifier.fillMaxSize().statusBarsPadding().padding(bottom = 76.dp).navigationBarsPadding().imePadding()) {
            when (tab) {
                Tab.DAYS -> DaysScreen(data, now, onRemove)
                Tab.LOG -> LogScreen(data, now) { onAdd(it); tab = Tab.VIEW }
                Tab.BODY -> BodyScreen(data, now, elapsed)
                else -> SettingsScreen(data.profile, onProfile)
            }
        }
        NavBar(tab, Modifier.align(Alignment.BottomCenter)) { tab = it }
        if (fact != null) FactCard(fact, onNextFact, onCloseFact)
    }
}

@Composable
private fun StatusBar(lightText: Boolean) {
    val window = LocalActivity.current?.window ?: return
    SideEffect { WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightStatusBars = !lightText }
}

@Composable
private fun NavBar(current: Tab, modifier: Modifier, onPick: (Tab) -> Unit) {
    val onView = current == Tab.VIEW
    val back = if (onView) Color(0xE6101C1E) else MaterialTheme.colorScheme.surface
    val ink = if (onView) Color.White else MaterialTheme.colorScheme.onSurfaceVariant
    Row(
        modifier.fillMaxWidth().background(back).navigationBarsPadding().height(76.dp).selectableGroup(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Tab.entries.forEach { t ->
            val on = t == current
            val tint = when { t == Tab.LOG -> if (onView) Color.White else MaterialTheme.colorScheme.onPrimary; on && !onView -> MaterialTheme.colorScheme.primary; on -> Color(0xFF8FF0BF); else -> ink.copy(alpha = .82f) }
            Column(
                Modifier.weight(1f).fillMaxHeight().clickable(role = Role.Tab) { onPick(t) }.semantics { selected = on },
                horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
            ) {
                if (t == Tab.LOG) Box(
                    Modifier.size(width = 54.dp, height = 36.dp).clip(RoundedCornerShape(12.dp)).background(if (onView) Color(0xFF0E8A5F) else MaterialTheme.colorScheme.primary),
                    contentAlignment = Alignment.Center,
                ) { Icon(painterResource(t.icon), null, Modifier.size(24.dp), tint) }
                else Icon(painterResource(t.icon), null, Modifier.size(26.dp), tint)
                Spacer(Modifier.height(4.dp))
                Text(t.label, style = MaterialTheme.typography.labelMedium, color = if (t == Tab.LOG) ink else tint)
            }
        }
    }
}

@Composable
private fun FactCard(fact: Fact, onNext: () -> Unit, onClose: () -> Unit) {
    BackHandler(onBack = onClose)
    Box(
        Modifier.fillMaxSize().background(Color(0x99070D12)).clickable(remember { androidx.compose.foundation.interaction.MutableInteractionSource() }, null, onClick = onClose),
        contentAlignment = Alignment.BottomCenter,
    ) {
        Surface(
            Modifier.padding(16.dp).navigationBarsPadding().fillMaxWidth().widthIn(max = 520.dp).clickable(remember { androidx.compose.foundation.interaction.MutableInteractionSource() }, null) {},
            shape = RoundedCornerShape(24.dp),
        ) {
            Column(Modifier.padding(24.dp)) {
                Text(fact.title, style = MaterialTheme.typography.headlineMedium)
                Spacer(Modifier.height(12.dp))
                Text(fact.body, style = MaterialTheme.typography.bodyLarge)
                Spacer(Modifier.height(10.dp))
                Text("출처: ${fact.source}", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(Modifier.height(22.dp))
                Button(onClose, Modifier.fillMaxWidth().heightIn(min = 52.dp), shape = RoundedCornerShape(14.dp)) { Text("오늘도 안 마실게요", style = MaterialTheme.typography.labelLarge) }
                TextButton(onNext, Modifier.fillMaxWidth().heightIn(min = 48.dp)) { Text("다른 이야기 보기", style = MaterialTheme.typography.labelLarge) }
            }
        }
    }
}
