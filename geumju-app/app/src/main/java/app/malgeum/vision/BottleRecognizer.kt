package app.malgeum.vision

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Matrix
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import app.malgeum.core.DrinkType
import com.google.android.gms.tasks.Tasks
import com.google.mediapipe.framework.image.BitmapImageBuilder
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.vision.imageclassifier.ImageClassifier
import com.google.mediapipe.tasks.vision.objectdetector.ObjectDetector
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.IOException

/** 사진 속 병 하나. 좌표는 사진 크기에 대한 0..1 비율. [type]이 null이면 세지 않는다. */
data class FoundBottle(val box: Box, val type: DrinkType?)

/** 사진에서 술병을 찾아 종류를 붙인다. 네트워크를 쓰지 않는다. */
object BottleRecognizer {
    suspend fun loadPhoto(context: Context, uri: Uri): Bitmap = withContext(Dispatchers.IO) {
        val bounds = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
        fun open() = context.contentResolver.openInputStream(uri) ?: throw IOException("사진을 열 수 없음")
        open().use { android.graphics.BitmapFactory.decodeStream(it, null, bounds) }
        var sample = 1
        while (maxOf(bounds.outWidth, bounds.outHeight) / (sample * 2) >= 1280) sample *= 2
        val raw = open().use {
            android.graphics.BitmapFactory.decodeStream(it, null, android.graphics.BitmapFactory.Options().apply { inSampleSize = sample })
        } ?: throw IOException("사진 형식을 읽을 수 없음")
        val turn = open().use { ExifInterface(it).rotationDegrees }
        val scale = (1600f / maxOf(raw.width, raw.height)).coerceAtMost(1f)
        val m = Matrix().apply { postScale(scale, scale); postRotate(turn.toFloat()) }
        Bitmap.createBitmap(raw, 0, 0, raw.width, raw.height, m, true).copy(Bitmap.Config.ARGB_8888, false)
    }

    suspend fun find(context: Context, photo: Bitmap): List<FoundBottle> = withContext(Dispatchers.Default) {
        val w = photo.width.toFloat(); val h = photo.height.toFloat()
        val boxes = detect(context, photo)
        val lines = readText(photo)

        val used = mutableSetOf<Int>()
        val found = mutableListOf<FoundBottle>()
        classifier(context).use { c ->
            for (b in boxes) {
                val label = lines.withIndex().filter { (_, l) -> b.contains((l.box.left + l.box.right) / 2, (l.box.top + l.box.bottom) / 2) }
                used += label.map { it.index }
                val crop = crop(photo, b) ?: continue
                val shape = c.classify(BitmapImageBuilder(crop).build()).classificationResult().classifications()
                    .firstOrNull()?.categories().orEmpty().associate { it.categoryName() to it.score() }
                val type = when (val v = BottleRules.judge(label.joinToString(" ") { it.value.text }, shape, colors(crop))) {
                    is Verdict.Drink -> v.type
                    Verdict.NotAlcohol -> null
                    Verdict.Glass -> continue
                }
                found += FoundBottle(Box(b.left / w, b.top / h, b.right / w, b.bottom / h), type)
            }
        }
        // 캔처럼 병으로 못 잡았어도 라벨에 술 이름이 보이면 하나로 센다.
        val extra = mutableListOf<Pair<Box, DrinkType>>()
        lines.forEachIndexed { i, l ->
            val v = if (i in used) null else BottleRules.byLabel(l.text)
            if (v is Verdict.Drink && extra.none { (b, t) -> t == v.type && b.left < l.box.right && l.box.left < b.right }) extra += l.box to v.type
        }
        found += extra.map { (b, t) -> FoundBottle(Box(b.left / w, b.top / h, b.right / w, b.bottom / h), t) }
        found.sortedBy { it.box.left }
    }

    private class Line(val text: String, val box: Box)

    private fun detect(context: Context, photo: Bitmap): List<Box> {
        val options = ObjectDetector.ObjectDetectorOptions.builder()
            .setBaseOptions(BaseOptions.builder().setModelAssetPath("efficientdet_lite2.tflite").build())
            .setScoreThreshold(.25f).setMaxResults(25).setCategoryAllowlist(listOf("bottle")).build()
        val minArea = photo.width * photo.height * .004f
        return ObjectDetector.createFromOptions(context, options).use { d ->
            BottleRules.dedupe(d.detect(BitmapImageBuilder(photo).build()).detections().map {
                val b = it.boundingBox()
                Box(b.left.coerceAtLeast(0f), b.top.coerceAtLeast(0f), b.right.coerceAtMost(photo.width.toFloat()), b.bottom.coerceAtMost(photo.height.toFloat())) to
                    (it.categories().firstOrNull()?.score() ?: 0f)
            }.filter { it.first.area > minArea })
        }
    }

    private fun classifier(context: Context) = ImageClassifier.createFromOptions(
        context, ImageClassifier.ImageClassifierOptions.builder()
            .setBaseOptions(BaseOptions.builder().setModelAssetPath("efficientnet_lite2.tflite").build())
            .setMaxResults(30).build(),
    )

    private fun readText(photo: Bitmap): List<Line> =
        TextRecognition.getClient(KoreanTextRecognizerOptions.Builder().build()).use { r ->
            Tasks.await(r.process(InputImage.fromBitmap(photo, 0))).textBlocks.flatMap { it.lines }.mapNotNull { l ->
                l.boundingBox?.let { Line(l.text, Box(it.left.toFloat(), it.top.toFloat(), it.right.toFloat(), it.bottom.toFloat())) }
            }
        }

    private fun crop(photo: Bitmap, b: Box): Bitmap? {
        val x = b.left.toInt(); val y = b.top.toInt()
        val w = (b.right.toInt() - x).coerceAtMost(photo.width - x); val h = (b.bottom.toInt() - y).coerceAtMost(photo.height - y)
        return if (w < 8 || h < 8) null else Bitmap.createBitmap(photo, x, y, w, h)
    }

    /** 배경이 섞이지 않게 병의 가운데 부분만 본다. */
    private fun colors(crop: Bitmap): ColorMix {
        val x = (crop.width * .2f).toInt(); val y = (crop.height * .15f).toInt()
        val w = (crop.width * .6f).toInt().coerceAtLeast(1); val h = (crop.height * .8f).toInt().coerceAtLeast(1)
        return ColorMix.of(IntArray(w * h).also { crop.getPixels(it, 0, w, x, y, w, h) })
    }
}
