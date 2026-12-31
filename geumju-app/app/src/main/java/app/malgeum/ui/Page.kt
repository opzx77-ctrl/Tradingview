package app.malgeum.ui

import androidx.activity.compose.LocalActivity
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.*
import androidx.compose.ui.unit.*
import androidx.core.view.WindowCompat
import app.malgeum.R
import app.malgeum.core.BottleLook

/** 지금 내 풍경. 모든 화면의 머리에 이어진다. */
data class Scenery(val scene: Scene, val bottle: BottleLook, val liquid: Float, val birds: Int)

val LocalScenery = compositionLocalOf { Scenery(app.malgeum.core.Stage.MORNING.scene, BottleLook(), 0f, 0) }

@Composable
fun StatusBarInk(light: Boolean) {
    val window = LocalActivity.current?.window ?: return
    SideEffect { WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightStatusBars = !light }
}

/** 위에는 내 풍경 한 조각, 아래에는 내용이 있는 화면 */
@Composable
fun Page(title: String, onBack: (() -> Unit)? = null, content: @Composable ColumnScope.() -> Unit) {
    val s = LocalScenery.current
    val back = MaterialTheme.colorScheme.background
    val scroll = rememberScrollState()
    val top = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()
    val head = 148.dp + top
    val past = with(LocalDensity.current) { scroll.value > (head - 48.dp - top).toPx() }
    val ink = inkOn(lerp(s.scene.skyMid, s.scene.skyLow, .2f))
    StatusBarInk(light = if (past) back.luminance() < .5f else ink == Color.White)
    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().verticalScroll(scroll)) {
            Box(Modifier.fillMaxWidth().height(head)) {
                Landscape(s.scene, Modifier.fillMaxSize(), s.bottle, s.liquid, birds = s.birds, moving = false, crop = Crop(3.1f, .575f, .26f))
                // 건물이나 산 위에서도 제목이 읽히게 하늘빛을 옅게 깐다.
                val sky = lerp(s.scene.skyMid, s.scene.skyLow, .2f)
                Box(Modifier.fillMaxSize().background(Brush.horizontalGradient(0f to sky.copy(alpha = .88f), .32f to sky.copy(alpha = .72f), .62f to sky.copy(alpha = 0f))))
                Row(Modifier.align(Alignment.BottomStart).padding(start = if (onBack == null) 22.dp else 8.dp, bottom = 50.dp), verticalAlignment = Alignment.CenterVertically) {
                    if (onBack != null) IconButton(onBack) { Icon(painterResource(R.drawable.ic_left), "뒤로", tint = ink) }
                    Text(title, Modifier.semantics { heading() }, fontFamily = Sign, fontSize = 34.sp, lineHeight = 42.sp, color = ink)
                }
                Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth().height(26.dp).background(back, RoundedCornerShape(topStart = 26.dp, topEnd = 26.dp)))
            }
            Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp), content = content)
            Spacer(Modifier.height(24.dp))
        }
        if (past) Box(Modifier.fillMaxWidth().height(top).background(back))
    }
}
