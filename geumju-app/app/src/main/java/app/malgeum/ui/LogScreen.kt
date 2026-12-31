package app.malgeum.ui

import android.graphics.Bitmap
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.*
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.*
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.*
import androidx.compose.ui.unit.*
import androidx.core.content.FileProvider
import app.malgeum.R
import app.malgeum.core.*
import app.malgeum.vision.*
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import java.io.File

@Composable
fun LogScreen(data: AppData, now: Long, sample: Pair<Bitmap, List<FoundBottle>>? = null, onSave: (DrinkLog) -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var photo by remember { mutableStateOf(sample?.first) }
    var found by remember { mutableStateOf(sample?.second.orEmpty()) }
    /** 사진과 별개로 손으로 더하거나 뺀 병 수 */
    var manual by remember { mutableStateOf(emptyMap<DrinkType, Double>()) }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }
    var people by rememberSaveable { mutableIntStateOf(1) }
    var at by rememberSaveable { mutableStateOf<Long?>(null) }

    val bottles = DrinkType.entries.associateWith { t -> (found.count { it.type == t } + (manual[t] ?: 0.0)).coerceAtLeast(0.0) }
    val total = bottles.values.sum()

    fun read(uri: Uri, delete: File? = null) = scope.launch {
        busy = true; message = null
        try {
            val p = BottleRecognizer.loadPhoto(context, uri)
            photo = p; found = emptyList(); manual = emptyMap()
            found = BottleRecognizer.find(context, p)
            if (found.none { it.type != null }) message = "술병을 못 찾았어요. 라벨이 보이게 더 가까이 찍거나 아래에서 직접 더해 주세요."
        } catch (e: CancellationException) { throw e
        } catch (e: Exception) {
            android.util.Log.e("Malgeum", "사진 인식 실패", e)
            message = "사진을 읽지 못했어요. 다시 찍거나 아래에서 직접 더해 주세요."
        } finally { busy = false; delete?.delete() }
    }

    val shot = remember { File(context.cacheDir, "shots/bottles.jpg") }
    val camera = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { ok -> if (ok) read(Uri.fromFile(shot), shot) }
    val gallery = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri -> if (uri != null) read(uri) }
    fun openCamera() {
        shot.parentFile?.mkdirs()
        try { camera.launch(FileProvider.getUriForFile(context, "${context.packageName}.files", shot)) }
        catch (_: android.content.ActivityNotFoundException) { message = "카메라 앱을 열 수 없어요. 앨범에서 골라 주세요." }
    }

    Page("마신 술") {
        val p = photo
        if (p == null) Panel {
            CountingBottles()
            Spacer(Modifier.height(14.dp))
            Text("빈 병을 모아 한 장 찍어 주세요", style = MaterialTheme.typography.titleLarge)
            Spacer(Modifier.height(4.dp))
            Muted("몇 병인지, 어떤 술인지 세어 드려요. 병이 겹치지 않고 라벨이 보이면 더 정확해요. 사진은 폰 밖으로 나가지 않아요.")
        } else PhotoResult(p, found, busy) { i ->
            // 누를 때마다 다음 종류로. 마지막은 '안 셈'.
            val order = DrinkType.entries + null
            found = found.mapIndexed { k, b -> if (k == i) b.copy(type = order[(order.indexOf(b.type) + 1) % order.size]) else b }
        }
        message?.let { Text(it, Modifier.padding(top = 10.dp).semantics { liveRegion = LiveRegionMode.Polite }, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.error) }
        Spacer(Modifier.height(12.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Button({ openCamera() }, Modifier.weight(1f).heightIn(min = 52.dp), enabled = !busy, shape = RoundedCornerShape(14.dp)) {
                Icon(painterResource(R.drawable.ic_camera), null, Modifier.size(22.dp)); Spacer(Modifier.width(8.dp))
                Text(if (p == null) "병 찍기" else "다시 찍기", style = MaterialTheme.typography.labelLarge)
            }
            FilledTonalButton(
                { gallery.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }, Modifier.weight(1f).heightIn(min = 52.dp), enabled = !busy,
                shape = RoundedCornerShape(14.dp), colors = ButtonDefaults.filledTonalButtonColors(MaterialTheme.colorScheme.surfaceVariant, MaterialTheme.colorScheme.onSurface),
            ) { Text("앨범에서 고르기", style = MaterialTheme.typography.labelLarge) }
        }
        Spacer(Modifier.height(16.dp))
        Panel {
            DrinkType.entries.forEach { t ->
                val n = bottles.getValue(t)
                Row(Modifier.fillMaxWidth().padding(vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
                    BottlePicture(t.look, Modifier.size(width = 34.dp, height = 52.dp))
                    Column(Modifier.weight(1f).padding(start = 10.dp)) {
                        Text(t.label, style = MaterialTheme.typography.titleMedium)
                        Text("${t.ml}ml, ${t.abv.short()}도", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    // 빼는 양은 지금 수량을 넘지 않는다.
                    Stepper("${n.short()}병", t.label, n > 0, { manual = manual + (t to (manual[t] ?: 0.0) - minOf(.5, n)) }, { manual = manual + (t to (manual[t] ?: 0.0) + .5) })
                }
            }
        }
        Spacer(Modifier.height(12.dp))
        Panel {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("몇 명이 나눠 마셨나요?", style = MaterialTheme.typography.titleMedium)
                    Muted("내 몫은 병 수를 사람 수로 나눠요")
                }
                Stepper("${people}명", "사람 수", people > 1, { people-- }, { if (people < 30) people++ })
            }
            Spacer(Modifier.height(16.dp))
            Text("마지막 잔은 언제였나요?", style = MaterialTheme.typography.titleMedium)
            Spacer(Modifier.height(10.dp))
            WhenPicker(now, at) { at = it }
        }
        Spacer(Modifier.height(14.dp))
        if (total > 0) {
            val g = DrinkLog(0, 0, bottles, people).myGrams
            val rise = Alcohol.rise(g, data.profile)
            Text("내 몫은 알코올 ${Math.round(g)}g", style = MaterialTheme.typography.titleMedium)
            Muted("몸에서 빠지는 데 ${hoursRange(Alcohol.hoursToMs(rise / Alcohol.AVERAGE), Alcohol.hoursToMs(rise / Alcohol.SLOW))} 걸려요")
            Spacer(Modifier.height(12.dp))
        }
        Button(
            { onSave(DrinkLog(System.currentTimeMillis(), at!!, bottles.filterValues { it > 0 }, people)) },
            Modifier.fillMaxWidth().heightIn(min = 54.dp), enabled = total > 0 && at != null && !busy, shape = RoundedCornerShape(14.dp),
        ) { Text(when { total <= 0 -> "마신 병을 더해 주세요"; at == null -> "마지막 잔 시각을 골라 주세요"; else -> "기록하고 시계 다시 시작" }, style = MaterialTheme.typography.labelLarge) }
    }
}

/** 찍으면 이렇게 세어 준다는 그림 */
@Composable
private fun CountingBottles() {
    val shelf = MaterialTheme.colorScheme.surfaceVariant
    val measurer = rememberTextMeasurer()
    Canvas(Modifier.fillMaxWidth().height(148.dp).clip(RoundedCornerShape(18.dp)).semantics { contentDescription = "병마다 이름을 붙여 세는 그림" }) {
        drawRect(shelf); drawRect(lerp(shelf, Color(0xFF8A6B4A), .35f), Offset(0f, size.height * .84f), Size(size.width, size.height * .16f))
        val h = size.height * .62f
        listOf(DrinkType.SOJU, DrinkType.SOJU, DrinkType.BEER, DrinkType.WINE, DrinkType.MAKGEOLLI).forEachIndexed { i, t ->
            val x = size.width * (.13f + .185f * i)
            drawBottle(t.look, x, size.height * .90f, h, body = .9f)
            val top = size.height * .90f - h * t.look.style.tall
            val half = h * .27f
            drawRoundRect(t.color, Offset(x - half, top - 5.dp.toPx()), Size(half * 2, size.height * .92f - top + 5.dp.toPx()), CornerRadius(7.dp.toPx()), Stroke(2.dp.toPx()))
            val text = measurer.measure(t.label, TextStyle(color = Color.White, fontFamily = Sign, fontSize = 11.sp))
            val tw = text.size.width + 8.dp.toPx(); val ty = (top - 5.dp.toPx() - text.size.height * .5f).coerceAtLeast(2.dp.toPx())
            drawRoundRect(t.color, Offset(x - tw / 2, ty), Size(tw, text.size.height + 3.dp.toPx()), CornerRadius(6.dp.toPx()))
            drawText(text, topLeft = Offset(x - text.size.width / 2, ty + 1.5.dp.toPx()))
        }
    }
}

@Composable
private fun PhotoResult(photo: Bitmap, found: List<FoundBottle>, busy: Boolean, onTap: (Int) -> Unit) {
    val measurer = rememberTextMeasurer()
    val image = remember(photo) { photo.asImageBitmap() }
    val tapped by rememberUpdatedState(onTap); val boxes by rememberUpdatedState(found)
    Column {
        BoxWithConstraints(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
            val ratio = photo.width / photo.height.toFloat()
            val w = minOf(maxWidth, 440.dp * ratio)
            Box(Modifier.width(w).aspectRatio(ratio).clip(RoundedCornerShape(16.dp))) {
                Canvas(
                    Modifier.fillMaxSize().semantics { contentDescription = "찾은 병 " + found.joinToString { it.type?.label ?: "안 셈" } }.pointerInput(Unit) {
                        detectTapGestures { o ->
                            val x = o.x / size.width; val y = o.y / size.height
                            boxes.withIndex().filter { it.value.box.contains(x, y) }.minByOrNull { it.value.box.area }?.let { tapped(it.index) }
                        }
                    },
                ) {
                    drawImage(image, dstSize = IntSize(size.width.toInt(), size.height.toInt()))
                    found.forEach { f ->
                        val color = f.type?.color ?: Color(0xFF6B7478)
                        val tl = Offset(f.box.left * size.width, f.box.top * size.height)
                        drawRoundRect(color, tl, Size((f.box.right - f.box.left) * size.width, (f.box.bottom - f.box.top) * size.height), CornerRadius(8.dp.toPx()), Stroke(3.dp.toPx()))
                        val text = measurer.measure(f.type?.label ?: "안 셈", TextStyle(color = Color.White, fontFamily = Sign, fontSize = 14.sp))
                        val pad = 6.dp.toPx()
                        val ty = tl.y.coerceIn(0f, size.height - text.size.height - pad)
                        drawRoundRect(color, Offset(tl.x, ty), Size(text.size.width + pad * 2, text.size.height + pad), CornerRadius(8.dp.toPx()))
                        drawText(text, topLeft = Offset(tl.x + pad, ty + pad / 2))
                    }
                }
                if (busy) Column(Modifier.fillMaxSize().background(Color(0x99070D12)), Arrangement.Center, Alignment.CenterHorizontally) {
                    CircularProgressIndicator(color = Color.White)
                    Text("병을 세는 중", Modifier.padding(top = 12.dp), color = Color.White, style = MaterialTheme.typography.titleMedium)
                }
            }
        }
        if (!busy && found.isNotEmpty()) Muted("종류가 틀렸으면 사진 속 병을 눌러 바꾸세요. 빠진 병은 아래에서 더하면 돼요.", Modifier.padding(top = 8.dp))
    }
}
