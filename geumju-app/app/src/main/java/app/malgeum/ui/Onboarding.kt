package app.malgeum.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.unit.*
import app.malgeum.core.*

/** 두 번만 묻는다. 언제 마셨는지, 그리고 분해 시간을 셀 몸. */
@Composable
fun Onboarding(now: Long, moving: Boolean, onDone: (Profile) -> Unit) {
    var p by remember { mutableStateOf(Profile()) }
    var at by remember { mutableStateOf<Long?>(null) }
    var second by remember { mutableStateOf(false) }
    var panel by remember { mutableIntStateOf(0) }
    BackHandler(second) { second = false; at = null }
    BoxWithConstraints(Modifier.fillMaxSize()) {
        val tallest = maxHeight * .74f
        Landscape(Stage.NIGHT.scene.copy(orbY = .34f), Modifier.fillMaxSize(), liquid = .8f, dizzy = .6f, moving = moving, crop = cropAbove(constraints.maxHeight, panel)?.copy(shift = 0f))
        Column(Modifier.statusBarsPadding().padding(start = 26.dp, end = 26.dp, top = 24.dp)) {
            Text("오늘도 맑음", fontFamily = Sign, fontSize = 50.sp, lineHeight = 58.sp, color = Color.White)
            if (!second) Text("안 마신 시간만큼 풍경이 맑아지고\n빈 술병에서 나무가 자랍니다.", Modifier.padding(top = 4.dp), style = MaterialTheme.typography.bodyLarge, color = Color.White)
        }
        Column(
            Modifier.align(Alignment.BottomCenter).widthIn(max = 560.dp).fillMaxWidth().heightIn(max = tallest).onSizeChanged { panel = it.height }
                .clip(RoundedCornerShape(topStart = 30.dp, topEnd = 30.dp)).background(MaterialTheme.colorScheme.surface)
                .verticalScroll(rememberScrollState()).navigationBarsPadding().padding(24.dp),
        ) {
            if (!second) {
                Text("마지막으로 마신 게 언제예요?", style = MaterialTheme.typography.headlineMedium)
                Muted("그때부터 금주 시계가 가요.", Modifier.padding(top = 2.dp, bottom = 16.dp))
                WhenPicker(now, at) { at = it }
                Spacer(Modifier.height(24.dp))
                BigButton(if (at == null) "마신 때를 골라 주세요" else "다음", enabled = at != null) { second = true }
            } else {
                Text("술이 빠지는 시간을 셀게요", style = MaterialTheme.typography.headlineMedium)
                Muted("성별과 몸무게에 따라 달라요. 폰 안에만 저장해요.", Modifier.padding(top = 2.dp, bottom = 16.dp))
                BodyInputs(p) { p = it }
                Spacer(Modifier.height(14.dp))
                BigButton("금주 시작") { onDone(p.copy(startAt = at!!, onboarded = true)) }
                Muted("매일 많이 마셔 왔다면 갑자기 끊을 때 손 떨림, 환각, 발작이 올 수 있어요. 먼저 병원과 상의하세요.", Modifier.padding(top = 14.dp))
            }
        }
    }
}
