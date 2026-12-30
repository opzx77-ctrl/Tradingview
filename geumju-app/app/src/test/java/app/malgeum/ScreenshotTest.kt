package app.malgeum

import android.graphics.Bitmap
import android.graphics.Canvas
import androidx.activity.ComponentActivity
import androidx.compose.runtime.Composable
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import app.malgeum.core.*
import app.malgeum.ui.*
import app.malgeum.vision.*
import org.junit.*
import org.junit.Assert.*
import org.junit.runner.RunWith
import org.robolectric.annotation.*
import java.io.File
import java.time.*

/** 화면을 그려 build/shots 에 PNG로 남긴다. */
@RunWith(AndroidJUnit4::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w411dp-h891dp-xhdpi")
class ScreenshotTest {
    @get:Rule val rule = createAndroidComposeRule<ComponentActivity>()
    private val now = LocalDateTime.of(2026, 12, 30, 9, 20).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()
    private val profile = Profile(Sex.MALE, 72, now - 40 * DAY, 60_000, true)
    private val logs = listOf(
        DrinkLog(1, now - 26 * DAY - 10 * HOUR, mapOf(DrinkType.BEER to 4.0), 2),
        DrinkLog(2, now - 14 * DAY - 9 * HOUR, mapOf(DrinkType.WINE to 1.0), 2),
        DrinkLog(3, now - 10 * HOUR, mapOf(DrinkType.SOJU to 3.0, DrinkType.BEER to 4.0), 2),
    )

    private fun shot(name: String, content: @Composable () -> Unit) {
        rule.setContent { MalgeumTheme(dark = name.endsWith("dark")) { content() } }
        rule.waitForIdle()
        val f = File("build/shots/$name.png").apply { parentFile!!.mkdirs() }
        val view = rule.activity.window.decorView
        val image = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888)
        rule.runOnUiThread { view.draw(Canvas(image)) }
        f.outputStream().use { image.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    private fun app(name: String, data: AppData, tab: Tab = Tab.VIEW, fact: Fact? = null) =
        shot(name) { App(data, fact, {}, {}, {}, {}, {}, clock = { now }, firstTab = tab, moving = false) }

    private fun sober(name: String, days: Double) = app(name, AppData(profile.copy(startAt = now - (days * DAY).toLong() - 12_345_000)))

    @Test fun s0() = app("00-night", AppData(profile, logs))
    @Test fun unknown() = app("18-unknown", AppData(profile.copy(startAt = now - HOUR)))
    @Test fun s1() = sober("01-after-rain", 1.2)
    @Test fun s2() = sober("02-first-light", 3.2)
    @Test fun s3() = sober("03-morning", 7.2)
    @Test fun s4() = sober("04-blossom", 14.5)
    @Test fun s5() = sober("05-summer", 31.0)
    @Test fun s6() = sober("06-sunset", 61.0)
    @Test fun s7() = sober("07-autumn", 101.0)
    @Test fun s8() = sober("08-snow", 181.0)
    @Test fun s9() = sober("09-aurora", 400.0)
    @Test fun fact() = app("10-fact", AppData(profile.copy(startAt = now - 5 * DAY)), fact = FACTS[0])
    @Test fun days() = app("11-days", AppData(profile, logs), Tab.DAYS)
    @Test fun body() = app("12-body", AppData(profile, logs), Tab.BODY)
    @Test fun settings() = app("13-settings", AppData(profile, logs), Tab.SETTINGS)
    @Test fun onboarding() = app("14-start", AppData())
    @Test fun bodyDark() = app("15-body-dark", AppData(profile, logs), Tab.BODY)
    @Test fun daysDark() = app("16-days-dark", AppData(profile, logs), Tab.DAYS)

    @Test fun `기록하면 병 수와 시각이 저장된다`() {
        var saved: DrinkLog? = null
        rule.setContent { MalgeumTheme { LogScreen(AppData(profile), now) { saved = it } } }
        rule.onNodeWithText("마신 병을 더해 주세요").assertIsNotEnabled()
        repeat(4) { rule.onNodeWithContentDescription("소주 늘리기").performScrollTo().performClick() }
        rule.onNodeWithContentDescription("소주 줄이기").performClick()
        rule.onNodeWithContentDescription("사람 수 늘리기").performScrollTo().performClick()
        rule.onNodeWithText("1시간 전").performScrollTo().performClick()
        rule.onNodeWithText("기록하고 시계 다시 시작").performScrollTo().performClick()
        assertEquals(mapOf(DrinkType.SOJU to 1.5), saved!!.bottles)
        assertEquals(2, saved!!.people); assertEquals(now - HOUR, saved!!.at)
    }

    @Test fun `사진 속 병을 누르면 종류가 바뀌고 수량도 따라간다`() {
        val photo = Bitmap.createBitmap(300, 300, Bitmap.Config.ARGB_8888).apply { eraseColor(0xFFB9A98E.toInt()) }
        val found = listOf(FoundBottle(Box(.05f, .1f, .3f, .9f), DrinkType.SOJU), FoundBottle(Box(.38f, .1f, .62f, .9f), DrinkType.SOJU), FoundBottle(Box(.7f, .1f, .95f, .9f), DrinkType.WINE))
        shot("17-log") { LogScreen(AppData(profile), now, photo to found) {} }
        rule.onNodeWithText("2병").assertExists()
        rule.onNodeWithContentDescription("찾은 병 소주, 소주, 와인").performTouchInput { click(percentOffset(.17f, .5f)) }
        rule.onNodeWithContentDescription("찾은 병 맥주, 소주, 와인").assertExists()
        rule.onNodeWithText("2병").assertDoesNotExist()
        assertEquals(3, rule.onAllNodesWithText("1병").fetchSemanticsNodes().size)
    }
}
