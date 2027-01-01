package app.malgeum.ui

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.*
import androidx.compose.ui.semantics.*
import androidx.compose.ui.unit.*
import app.malgeum.core.*

@Composable
fun BottleScreen(look: BottleLook, scene: Scene, birds: Int, liquid: Float, moving: Boolean, onChange: (BottleLook) -> Unit, onClose: () -> Unit) {
    val c = MaterialTheme.colorScheme
    Column(Modifier.fillMaxSize().background(c.background)) {
        Box(Modifier.fillMaxWidth().weight(1f)) {
            Landscape(scene, Modifier.fillMaxSize(), look, liquid, birds = birds, moving = moving, crop = Crop(3.0f, .612f))
        }
        Column(Modifier.fillMaxWidth().navigationBarsPadding().padding(horizontal = 16.dp, vertical = 16.dp)) {
            Text("어떤 병에 키울까요?", Modifier.padding(start = 4.dp, bottom = 12.dp).semantics { heading() }, style = MaterialTheme.typography.headlineMedium)
            BottleStyle.entries.chunked(4).forEach { row ->
                Row(Modifier.padding(bottom = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    row.forEach { s ->
                        val on = s == look.style
                        Column(
                            Modifier.weight(1f).clip(RoundedCornerShape(16.dp)).background(c.surface).border(2.5.dp, if (on) c.primary else Color.Transparent, RoundedCornerShape(16.dp))
                                .clickable { onChange(BottleLook(s)) }.semantics { selected = on }.padding(top = 8.dp, bottom = 9.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            BottlePicture(if (on) look else BottleLook(s), Modifier.size(width = 60.dp, height = 78.dp))
                            Text(s.label, Modifier.padding(top = 5.dp), style = MaterialTheme.typography.labelMedium, color = if (on) c.primary else c.onSurface)
                        }
                    }
                }
            }
            Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), Arrangement.SpaceBetween) {
                Glass.entries.forEach { g ->
                    val on = g == look.glass
                    Box(
                        Modifier.size(46.dp).clip(CircleShape).border(2.5.dp, if (on) c.primary else Color.Transparent, CircleShape).clickable { onChange(look.copy(glass = g)) }.semantics { selected = on; contentDescription = "${g.label} 유리" }.padding(6.dp)
                            .clip(CircleShape).background(g.color).border(1.dp, c.outline, CircleShape),
                    )
                }
            }
            Button(onClose, Modifier.padding(top = 8.dp).fillMaxWidth().heightIn(min = 56.dp), shape = RoundedCornerShape(18.dp)) { Text("이 병에 키우기", style = MaterialTheme.typography.labelLarge) }
        }
    }
}
