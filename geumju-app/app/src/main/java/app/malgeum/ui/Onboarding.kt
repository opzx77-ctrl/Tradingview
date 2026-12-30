package app.malgeum.ui

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.*
import app.malgeum.core.*

@Composable
fun Onboarding(now: Long, moving: Boolean, onDone: (Profile) -> Unit) {
    var p by remember { mutableStateOf(Profile()) }
    var at by remember { mutableStateOf<Long?>(null) }
    Box(Modifier.fillMaxSize()) {
        Landscape(Stage.NIGHT.scene, Modifier.fillMaxSize(), liquid = .8f, dizzy = .6f, moving = moving)
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).statusBarsPadding().navigationBarsPadding().padding(16.dp)) {
            Text("오늘도 맑음", Modifier.padding(start = 8.dp, top = 28.dp), fontFamily = Sign, fontSize = 46.sp, lineHeight = 54.sp, color = Color.White)
            Text("안 마신 시간만큼 풍경이 맑아지고\n빈 술병에서 나무가 자랍니다.", Modifier.padding(start = 8.dp, top = 6.dp, bottom = 24.dp), style = MaterialTheme.typography.bodyLarge, color = Color.White)
            Panel {
                Text("마지막으로 마신 게 언제예요?", style = MaterialTheme.typography.titleLarge)
                Spacer(Modifier.height(12.dp))
                WhenPicker(now, at) { at = it }
                Spacer(Modifier.height(22.dp))
                Text("알코올 분해 시간 계산에 써요", style = MaterialTheme.typography.titleLarge)
                Spacer(Modifier.height(10.dp))
                BodyInputs(p) { p = it }
                Spacer(Modifier.height(12.dp))
                Button({ onDone(p.copy(startAt = at!!, onboarded = true)) }, Modifier.fillMaxWidth().heightIn(min = 52.dp), enabled = at != null, shape = RoundedCornerShape(14.dp)) {
                    Text(if (at == null) "마신 때를 골라 주세요" else "금주 시작", style = MaterialTheme.typography.labelLarge)
                }
                Spacer(Modifier.height(14.dp))
                Muted("매일 많이 마셔 왔다면 갑자기 끊을 때 손 떨림, 환각, 발작이 올 수 있어요. 먼저 병원과 상의하세요.")
            }
        }
    }
}
