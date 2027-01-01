package app.malgeum

import android.graphics.Bitmap
import android.graphics.Canvas
import androidx.activity.ComponentActivity
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.unit.*
import androidx.test.ext.junit.runners.AndroidJUnit4
import app.malgeum.core.*
import app.malgeum.ui.*
import org.junit.*
import org.junit.Assert.assertEquals
import org.junit.runner.RunWith
import org.robolectric.annotation.*
import java.io.File
import java.time.*

/** 스토어 이미지의 재료를 진짜 앱 화면에서 뽑아 build/store 에 남긴다. 합치기는 tools/store_images.py */
@RunWith(AndroidJUnit4::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w392dp-h800dp-xxhdpi")
class StoreArtTest {
    @get:Rule val rule = createAndroidComposeRule<ComponentActivity>()
    private val now = LocalDateTime.of(2026, 12, 30, 9, 20).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()
    private val me = Profile(Sex.MALE, 70, now - 60 * DAY, 60_000, true)

    private fun save(name: String, image: Bitmap) = File("build/store/$name.png").apply { parentFile!!.mkdirs() }.outputStream().use { image.compress(Bitmap.CompressFormat.PNG, 100, it) }
    private fun screen(name: String, content: @Composable () -> Unit) {
        rule.setContent { MalgeumTheme(dark = false, content = content) }; rule.waitForIdle(); keep(name)
    }
    private fun keep(name: String) {
        rule.waitForIdle()
        val v = rule.activity.window.decorView
        val b = Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888)
        rule.runOnUiThread { v.draw(Canvas(b)) }; save(name, b)
    }
    private fun app(name: String, d: AppData, tab: Tab = Tab.VIEW, over: String? = null) =
        screen(name) { App(d, null, {}, {}, {}, {}, {}, {}, clock = { now }, firstTab = tab, firstOver = over, moving = false) }
    private fun sober(days: Int, style: BottleStyle = BottleStyle.SOJU, birds: Int = 0) =
        AppData(me.copy(startAt = now - days * DAY - 5 * HOUR - 1_234_000, bottle = BottleLook(style)), learned = Lesson.entries.take(birds).map { it.id }.toSet())
    private val drank = listOf(
        DrinkLog(1, now - 26 * DAY - 10 * HOUR, mapOf(DrinkType.BEER to 4.0), 2), DrinkLog(2, now - 14 * DAY - 9 * HOUR, mapOf(DrinkType.WINE to 1.0), 2),
        DrinkLog(3, now - 10 * HOUR, mapOf(DrinkType.SOJU to 3.0, DrinkType.BEER to 4.0), 2),
    )

    @Test fun home() = app("1-home", sober(36, birds = 6))
    @Test fun aurora() = app("8-aurora", sober(372, BottleStyle.GOURD, 8))
    @Test fun bottle() = app("3-bottle", sober(20, BottleStyle.WINE, 4), over = "bottle")
    @Test fun body() = app("4-body", AppData(me, drank), Tab.BODY)
    @Test fun log() = app("2-log", sober(15), Tab.LOG)
    @Test fun days() = app("5-days", AppData(me, drank.take(2)), Tab.DAYS)
    @Test fun learn() = app("6-learn", sober(9).copy(learned = setOf("brain", "liver", "heart", "gut", "sleep")), Tab.LEARN)
    @Test fun lesson() {
        screen("7-lesson") { LessonScreen(Lesson.LIVER, false, {}, {}) }
        rule.onNodeWithText("다음").performClick(); keep("7-lesson")
    }

    @Test fun icon() {
        // 적응형 아이콘에서 실제로 보이는 가운데 72dp만 512px로 그린다.
        val b = Bitmap.createBitmap(512, 512, Bitmap.Config.ARGB_8888); val c = Canvas(b)
        val full = 512 * 108 / 72; val off = (full - 512) / 2
        for (id in listOf(R.drawable.ic_bg, R.drawable.ic_fg)) rule.activity.getDrawable(id)!!.apply { setBounds(-off, -off, full - off, full - off); draw(c) }
        save("icon", b)
    }

    @Test @Config(qualifiers = "w512dp-h250dp-land-xhdpi") fun feature() {
        screen("feature") {
            Box(Modifier.fillMaxSize()) {
                Landscape(Stage.BLOSSOM.scene, Modifier.fillMaxSize(), birds = 7, moving = false, crop = Crop(2.05f, .535f, .24f))
                Column(Modifier.align(Alignment.CenterStart).padding(start = 36.dp, bottom = 34.dp)) {
                    Text("오늘도 맑음", fontFamily = Sign, fontSize = 50.sp, lineHeight = 60.sp, color = Color(0xFF10241F))
                    Text("안 마신 시간만큼 자라는 나무", fontFamily = Sign, fontSize = 20.sp, color = Color(0xFF10241F))
                }
            }
        }
        val v = rule.activity.window.decorView
        assertEquals(1024 to 500, v.width to v.height)
    }
}
