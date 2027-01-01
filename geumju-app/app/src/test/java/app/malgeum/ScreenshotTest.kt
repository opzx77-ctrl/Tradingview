package app.malgeum

import android.graphics.Bitmap
import android.graphics.Canvas
import androidx.activity.ComponentActivity
import androidx.compose.runtime.Composable
import androidx.compose.foundation.layout.*
import androidx.compose.ui.unit.dp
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
        save(name)
    }

    private fun save(name: String) {
        rule.waitForIdle()
        val f = File("build/shots/$name.png").apply { parentFile!!.mkdirs() }
        val view = rule.activity.window.decorView
        val image = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888)
        rule.runOnUiThread { view.draw(Canvas(image)) }
        f.outputStream().use { image.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    private fun app(name: String, data: AppData, tab: Tab = Tab.VIEW, fact: Lesson? = null, over: String? = null) =
        shot(name) { App(data, fact, {}, {}, {}, {}, {}, {}, clock = { now }, firstTab = tab, firstOver = over, moving = false) }

    private fun sober(name: String, days: Double) = app(name, AppData(profile.copy(startAt = now - (days * DAY).toLong() - 12_345_000)))

    @Test fun s0() = app("00-night", AppData(profile, logs))
    @Test fun unknown() = app("18-unknown", AppData(profile.copy(startAt = now - HOUR)))
    private val some = setOf("brain", "liver", "heart", "sleep")
    private fun week(style: BottleStyle, days: Int = 8, birds: Int = 4, glass: Glass = style.glass) =
        AppData(profile.copy(startAt = now - days * DAY, bottle = BottleLook(style, glass)), learned = Lesson.entries.take(birds).map { it.id }.toSet())

    @Test fun learn() = app("20-learn", week(BottleStyle.SOJU).copy(learned = some), Tab.LEARN)
    @Test fun learnDark() = app("21-learn-dark", week(BottleStyle.SOJU).copy(learned = some), Tab.LEARN)
    @Test fun lesson() = app("22-lesson", week(BottleStyle.SOJU), over = "brain")
    @Test fun bottle() = app("23-bottle", week(BottleStyle.GOURD, 16), over = "bottle")
    @Test fun wine() = app("24-wine", week(BottleStyle.WINE, 35, 13))
    @Test fun can() = app("25-can", week(BottleStyle.CAN, 5, 2))
    @Test fun whisky() = app("26-whisky", week(BottleStyle.WHISKY, 105, 9, Glass.PINK))
    @Test fun s1() = sober("01-after-rain", 1.2)
    @Test fun s2() = sober("02-first-light", 3.2)
    @Test fun s3() = sober("03-morning", 7.2)
    @Test fun s4() = sober("04-blossom", 14.5)
    @Test fun s5() = sober("05-summer", 31.0)
    @Test fun s6() = sober("06-sunset", 61.0)
    @Test fun s7() = sober("07-autumn", 101.0)
    @Test fun s8() = sober("08-snow", 181.0)
    @Test fun s9() = sober("09-aurora", 400.0)
    @Test fun fact() = app("10-fact", AppData(profile.copy(startAt = now - 5 * DAY)), fact = Lesson.LIVER)
    @Test fun days() = app("11-days", AppData(profile, logs), Tab.DAYS)
    @Test fun body() = app("12-body", AppData(profile, logs), Tab.BODY)
    @Test fun settings() = app("13-settings", AppData(profile, logs), over = "settings")
    @Test fun onboarding() = app("14-start", AppData())
    @Test fun bodyDark() = app("15-body-dark", AppData(profile, logs), Tab.BODY)
    @Test fun daysDark() = app("16-days-dark", AppData(profile, logs), Tab.DAYS)

    @Test @Config(qualifiers = "w360dp-h640dp-xhdpi", fontScale = 1.3f) fun small() = app("30-small", week(BottleStyle.SOJU, 35, 3))
    @Test @Config(qualifiers = "w360dp-h640dp-xhdpi", fontScale = 1.3f) fun smallLearn() = app("31-small-learn", week(BottleStyle.SOJU, 35, 3), Tab.LEARN)
    @Test @Config(qualifiers = "w360dp-h640dp-xhdpi", fontScale = 1.3f) fun smallBottle() = app("32-small-bottle", week(BottleStyle.SOJU, 35, 3), over = "bottle")
    @Test @Config(qualifiers = "w360dp-h640dp-xhdpi", fontScale = 1.3f) fun smallFact() = app("33-small-fact", week(BottleStyle.SOJU, 35, 3), fact = Lesson.BRAIN)

    @Test fun quiz() {
        var done = false
        shot("27-quiz") { LessonScreen(Lesson.LIVER, false, { done = true }, {}) }
        rule.onNodeWithText("다음").performClick(); rule.onNodeWithText("다음").performClick(); rule.onNodeWithText("문제 풀기").performClick()
        rule.onNodeWithText("답을 골라 주세요").assertIsNotEnabled()
        rule.onNodeWithText("평생 그대로다").performScrollTo().performClick()
        rule.onNodeWithText("아쉬워요. 다시 골라 보세요.").assertExists()
        rule.onNodeWithText("답을 골라 주세요").assertIsNotEnabled()
        rule.onNodeWithText("술을 끊으면 좋아질 수 있다").performScrollTo().performClick()
        save("28-quiz-right")
        rule.onNodeWithText("마치고 새 부르기").performClick()
        assertTrue(done)
    }

    @Test fun `새 풍경이 열리면 한 번 보여준다`() {
        var seen: Stage? = null
        val d = AppData(profile.copy(startAt = now - 7 * DAY - HOUR), seen = Stage.FIRST_LIGHT.ordinal)
        shot("34-opening") { App(d, Lesson.LIVER, {}, {}, {}, {}, {}, {}, onSeen = { seen = it }, clock = { now }, moving = false) }
        rule.onNodeWithText("맑은 아침이 열렸어요").assertExists(); rule.onNodeWithText("오늘도 안 마실게요").assertDoesNotExist()
        rule.onNodeWithText("계속 걸어갈게요").performClick()
        assertEquals(Stage.MORNING, seen)
    }

    @Test fun `예전 기록이나 다시 시작한 기록은 조용히 맞춘다`() {
        var seen: Stage? = null
        rule.setContent { MalgeumTheme { App(AppData(profile.copy(startAt = now - DAY - HOUR), seen = Stage.SUMMER.ordinal), null, {}, {}, {}, {}, {}, {}, onSeen = { seen = it }, clock = { now }, moving = false) } }
        rule.waitForIdle(); assertEquals(Stage.AFTER_RAIN, seen)
        rule.onNodeWithText("계속 걸어갈게요").assertDoesNotExist()
    }

    @Test fun start2() {
        shot("35-start2") { App(AppData(), null, {}, {}, {}, {}, {}, {}, clock = { now }, moving = false) }
        rule.onNodeWithText("방금").performClick(); rule.onNodeWithText("다음").performClick(); save("35-start2")
    }
    @Test fun logEmpty() = app("36-log-empty", AppData(profile.copy(startAt = now - 15 * DAY)), Tab.LOG)
    @Test fun daysLong() = app("37-days-long", week(BottleStyle.SOJU, 25), Tab.DAYS)
    @Test @Config(qualifiers = "w360dp-h640dp-xhdpi", fontScale = 1.3f) fun smallStart() = app("38-small-start", AppData())
    @Test fun lesson3() { shot("39-lesson3") { LessonScreen(Lesson.HEART, false, {}, {}) }; repeat(2) { rule.onNodeWithText("다음").performClick() }; save("39-lesson3") }

    @Test fun art() = shot("29-art") {
        androidx.compose.foundation.layout.FlowRow { Lesson.entries.forEach { LessonPicture(it, androidx.compose.ui.Modifier.size(128.dp).padding(8.dp)) } }
    }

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
