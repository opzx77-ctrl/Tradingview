package app.malgeum.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import app.malgeum.R
import app.malgeum.core.Profile

@Composable
fun SettingsScreen(profile: Profile, onBack: () -> Unit, onPrivacy: () -> Unit, onLicenses: () -> Unit, onErase: () -> Unit, onProfile: (Profile) -> Unit) {
    val context = LocalContext.current
    var asking by remember { mutableStateOf(false) }
    if (asking) AlertDialog(
        { asking = false }, containerColor = MaterialTheme.colorScheme.surface,
        confirmButton = { TextButton({ asking = false; onErase() }) { Text("모두 지우기", color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.labelLarge) } },
        dismissButton = { TextButton({ asking = false }) { Text("그대로 두기", style = MaterialTheme.typography.labelLarge) } },
        title = { Text("기록을 모두 지울까요?", style = MaterialTheme.typography.titleLarge) },
        text = { Text("금주 시계, 마신 술, 배운 공부와 새가 모두 사라지고 되돌릴 수 없어요.", style = MaterialTheme.typography.bodyLarge) },
    )
    Page("설정", onBack) {
        Panel { BodyInputs(profile, onProfile) }
        Spacer(Modifier.height(12.dp))
        Panel {
            Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
                Text("일주일 술값", style = MaterialTheme.typography.titleMedium)
                Text(won(profile.weeklySpend.toLong()), style = MaterialTheme.typography.titleLarge)
            }
            Dial(profile.weeklySpend / 5000f, 0f..60f, "일주일 술값") { onProfile(profile.copy(weeklySpend = Math.round(it) * 5000)) }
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
            BigButton("1577-0199 전화하기") {
                try { context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:15770199"))) } catch (_: android.content.ActivityNotFoundException) {}
            }
        }
        Spacer(Modifier.height(12.dp))
        Panel {
            LinkRow("개인정보 처리방침", onPrivacy)
            HorizontalDivider(color = MaterialTheme.colorScheme.surfaceVariant)
            LinkRow("오픈소스 라이선스", onLicenses)
            HorizontalDivider(color = MaterialTheme.colorScheme.surfaceVariant)
            LinkRow("기록 모두 지우기") { asking = true }
        }
        val version = remember { context.packageManager.getPackageInfo(context.packageName, 0).versionName }
        Muted("오늘도 맑음 $version\n이 앱은 의료기기가 아니며 병을 진단하거나 치료하지 않아요. 건강이 걱정되면 의사와 상의하세요.", Modifier.padding(horizontal = 6.dp, vertical = 16.dp))
    }
}

@Composable
private fun LinkRow(text: String, onClick: () -> Unit) = Row(Modifier.fillMaxWidth().clickable(onClick = onClick).heightIn(min = 52.dp), Arrangement.SpaceBetween, Alignment.CenterVertically) {
    Text(text, style = MaterialTheme.typography.titleMedium)
    Icon(painterResource(R.drawable.ic_right), null, Modifier.size(20.dp), MaterialTheme.colorScheme.onSurfaceVariant)
}

/** assets의 글을 보여준다. '# '로 시작하는 줄은 제목이다. */
@Composable
fun TextScreen(title: String, asset: String, onBack: () -> Unit) {
    val context = LocalContext.current
    val parts = remember(asset) { context.assets.open(asset).bufferedReader().readText().split(Regex("\n\\s*\n")).map { it.trim('\n') } }
    Page(title, onBack) {
        Panel { parts.forEach { p ->
            if (p.startsWith("# ")) Text(p.drop(2), Modifier.padding(top = 10.dp, bottom = 6.dp), style = MaterialTheme.typography.titleLarge)
            else Text(p, Modifier.padding(bottom = 12.dp), style = MaterialTheme.typography.bodyMedium)
        } }
    }
}
