package app.malgeum.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.*
import androidx.compose.ui.semantics.*
import androidx.compose.ui.unit.*
import app.malgeum.core.Stage

/** 새 풍경이 열리는 순간. 지난 풍경이 서서히 새 풍경으로 바뀐다. */
@Composable
fun StageOpening(from: Stage, to: Stage, moving: Boolean, onDone: () -> Unit) {
    val s = LocalScenery.current
    val turn = remember { Animatable(if (moving) 0f else 1f) }
    LaunchedEffect(to) { turn.animateTo(1f, tween(3200, 500, EaseInOutCubic)) }
    BackHandler(onBack = onDone)
    val scene = mix(from.scene, to.scene, turn.value)
    val show = ((turn.value - .55f) / .45f).coerceIn(0f, 1f)
    val ink = to.scene.ink
    StatusBarInk(light = scene.ink == Color.White)
    Box(Modifier.fillMaxSize().clickable(remember { MutableInteractionSource() }, null) {}) {
        Landscape(scene, Modifier.fillMaxSize(), s.bottle, birds = s.birds, moving = moving)
        Column(Modifier.fillMaxWidth().statusBarsPadding().padding(horizontal = 28.dp, vertical = 36.dp).alpha(show).semantics { liveRegion = LiveRegionMode.Polite }, horizontalAlignment = Alignment.CenterHorizontally) {
            Text("술 없이 ${to.afterHours / 24}일", style = MaterialTheme.typography.titleLarge, color = ink)
            Text(to.title.iGa() + " 열렸어요", Modifier.padding(top = 6.dp), fontFamily = Sign, fontSize = 38.sp, lineHeight = 48.sp, color = ink)
            Text(to.note, Modifier.padding(top = 8.dp), style = MaterialTheme.typography.bodyLarge, color = ink, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
        }
        Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth().background(Brush.verticalGradient(listOf(Color.Transparent, to.scene.panel.copy(alpha = .75f)))).navigationBarsPadding().padding(start = 24.dp, end = 24.dp, top = 60.dp, bottom = 24.dp).alpha(show)) {
            BigButton("계속 걸어갈게요", onClick = onDone)
        }
    }
}
