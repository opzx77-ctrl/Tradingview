package app.malgeum.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.*
import androidx.compose.ui.unit.dp
import app.malgeum.core.Profile

@Composable
fun SettingsScreen(profile: Profile, onProfile: (Profile) -> Unit) {
    val context = LocalContext.current
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp)) {
        ScreenTitle("설정")
        Panel { BodyInputs(profile, onProfile) }
        Spacer(Modifier.height(12.dp))
        Panel {
            Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
                Text("일주일 술값", style = MaterialTheme.typography.titleMedium)
                Text(won(profile.weeklySpend.toLong()), style = MaterialTheme.typography.titleLarge)
            }
            Slider(profile.weeklySpend / 5000f, { onProfile(profile.copy(weeklySpend = Math.round(it) * 5000)) }, valueRange = 0f..60f, modifier = Modifier.semantics { contentDescription = "일주일 술값" })
            Muted("평소 쓰던 만큼 맞춰 두면 아낀 돈을 계산해요.")
        }
        Spacer(Modifier.height(12.dp))
        Panel {
            Text("혼자 끊기 힘들다면", style = MaterialTheme.typography.titleLarge)
            Spacer(Modifier.height(6.dp))
            Text("술을 멈춘 뒤 손이 떨리거나 헛것이 보이거나 발작이 오면 바로 119에 전화하거나 응급실로 가세요.", style = MaterialTheme.typography.bodyLarge)
            Spacer(Modifier.height(6.dp))
            Muted("정신건강상담전화는 24시간 열려 있고, 가까운 중독관리통합지원센터도 안내해 줘요.")
            Spacer(Modifier.height(12.dp))
            Button(
                { try { context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:15770199"))) } catch (_: android.content.ActivityNotFoundException) {} },
                Modifier.fillMaxWidth().heightIn(min = 50.dp), shape = RoundedCornerShape(14.dp),
            ) { Text("1577-0199 전화하기", style = MaterialTheme.typography.labelLarge) }
        }
        Spacer(Modifier.height(20.dp))
    }
}
