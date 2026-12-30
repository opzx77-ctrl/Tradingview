package app.malgeum.ui

import android.app.DatePickerDialog
import android.app.TimePickerDialog
import android.content.Context
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.*
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import app.malgeum.core.*
import java.time.*

@Composable
fun ScreenTitle(text: String) = Text(text, Modifier.padding(top = 18.dp, bottom = 14.dp).semantics { heading() }, style = MaterialTheme.typography.headlineMedium)

@Composable
fun Panel(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) =
    Surface(modifier.fillMaxWidth(), shape = RoundedCornerShape(20.dp)) { Column(Modifier.padding(18.dp), content = content) }

@Composable
fun Muted(text: String, modifier: Modifier = Modifier) =
    Text(text, modifier, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)

@Composable
fun Stepper(value: String, label: String, canLess: Boolean, onLess: () -> Unit, onMore: () -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        StepButton("−", "$label 줄이기", canLess, onLess)
        Text(value, Modifier.widthIn(min = 58.dp), textAlign = TextAlign.Center, style = MaterialTheme.typography.titleLarge)
        StepButton("+", "$label 늘리기", true, onMore)
    }
}

@Composable
private fun StepButton(sign: String, label: String, enabled: Boolean, onClick: () -> Unit) = Box(
    Modifier.size(48.dp).padding(3.dp).clip(CircleShape).background(MaterialTheme.colorScheme.surfaceVariant).clickable(enabled, onClickLabel = label, onClick = onClick)
        .semantics { contentDescription = label }.alpha(if (enabled) 1f else .35f),
    contentAlignment = Alignment.Center,
) { Text(sign, style = MaterialTheme.typography.titleLarge) }

@Composable
fun Choice(text: String, on: Boolean, onClick: () -> Unit) {
    val c = MaterialTheme.colorScheme
    Box(
        Modifier.heightIn(min = 46.dp).clip(RoundedCornerShape(12.dp)).background(if (on) c.primary else c.surfaceVariant).clickable(onClick = onClick)
            .semantics { selected = on }.padding(horizontal = 15.dp, vertical = 11.dp),
        contentAlignment = Alignment.Center,
    ) { Text(text, style = MaterialTheme.typography.labelLarge, color = if (on) c.onPrimary else c.onSurface) }
}

/** 마지막 잔 시각 고르기. 미래는 고를 수 없다. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun WhenPicker(now: Long, value: Long?, onPick: (Long) -> Unit) {
    val context = LocalContext.current
    var picked by remember { mutableStateOf<String?>(null) }
    val lastNight = LocalDate.now(Clock.fixed(Instant.ofEpochMilli(now), zone)).minusDays(1).atTime(23, 0).atZone(zone).toInstant().toEpochMilli()
    val options = listOf("방금" to now, "1시간 전" to now - HOUR, "3시간 전" to now - 3 * HOUR, "어젯밤 11시" to lastNight)
    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        options.forEach { (label, at) -> Choice(label, picked == label) { picked = label; onPick(at) } }
        Choice(if (picked == "직접" && value != null) value.pattern("M월 d일 a h:mm") else "직접 고르기", picked == "직접") {
            pickDateTime(context, value ?: now) { picked = "직접"; onPick(it.coerceAtMost(System.currentTimeMillis())) }
        }
    }
}

private fun pickDateTime(context: Context, start: Long, onPick: (Long) -> Unit) {
    val s = Instant.ofEpochMilli(start).atZone(zone)
    DatePickerDialog(context, { _, y, m, d ->
        TimePickerDialog(context, { _, h, min -> onPick(LocalDateTime.of(y, m + 1, d, h, min).atZone(zone).toInstant().toEpochMilli()) }, s.hour, s.minute, false).show()
    }, s.year, s.monthValue - 1, s.dayOfMonth).apply { datePicker.maxDate = System.currentTimeMillis() }.show()
}

@Composable
fun BodyInputs(p: Profile, onChange: (Profile) -> Unit) {
    Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
        Text("성별", style = MaterialTheme.typography.titleMedium)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) { Sex.entries.forEach { s -> Choice(s.label, p.sex == s) { onChange(p.copy(sex = s)) } } }
    }
    Spacer(Modifier.height(10.dp))
    Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
        Text("몸무게", style = MaterialTheme.typography.titleMedium)
        Text("${p.weightKg}kg", style = MaterialTheme.typography.titleLarge)
    }
    Slider(p.weightKg.toFloat(), { onChange(p.copy(weightKg = Math.round(it))) }, valueRange = 35f..150f, modifier = Modifier.semantics { contentDescription = "몸무게" })
}
