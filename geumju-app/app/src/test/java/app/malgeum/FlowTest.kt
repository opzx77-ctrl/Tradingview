package app.malgeum

import android.provider.Settings
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import app.malgeum.core.*
import org.junit.*
import org.junit.Assert.*
import org.junit.rules.*
import org.junit.runner.RunWith
import org.robolectric.annotation.*
import java.io.File

/** 진짜 MainActivity로 처음 켠 순간부터 기록하고 지우기까지 */
@RunWith(AndroidJUnit4::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w411dp-h891dp-xhdpi")
class FlowTest {
    private val rule = createAndroidComposeRule<MainActivity>()
    private val still = object : ExternalResource() {
        override fun before() {
            val c = ApplicationProvider.getApplicationContext<android.app.Application>()
            Settings.Global.putFloat(c.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 0f)
        }
    }
    @get:Rule val rules: RuleChain = RuleChain.outerRule(still).around(rule)

    // AtomicFile로 읽으면 쓰는 중인 임시 파일을 지우므로 파일을 그냥 읽는다.
    private fun saved() = Store.decode(File(rule.activity.filesDir, "malgeum.json").readText())
    private fun tab(name: String) = rule.onNode(hasText(name) and isSelectable()).performClick()

    @Test fun `처음 설정하고 술을 기록했다가 지운다`() {
        rule.onNodeWithText("마신 때를 골라 주세요").assertIsNotEnabled()
        rule.onNodeWithText("3시간 전").performClick()
        rule.onNodeWithText("다음").performScrollTo().performClick()
        rule.onNodeWithText("금주 시작").performScrollTo().performClick()
        rule.onNodeWithText("오늘도 안 마실게요").performClick()
        rule.onNodeWithText("얼마나 마셨는지 알려 주세요").assertExists()

        tab("마신 술")
        repeat(2) { rule.onNodeWithContentDescription("소주 늘리기").performScrollTo().performClick() }
        rule.onNodeWithText("방금").performScrollTo().performClick()
        rule.onNodeWithText("기록하고 시계 다시 시작").performScrollTo().performClick()
        rule.onNodeWithText("몸에 아직 술이 남아 있어요").assertExists()
        rule.waitUntil(5000) { saved().logs.size == 1 }
        assertEquals(1.0, saved().logs[0].bottles[DrinkType.SOJU]!!, 0.0)

        tab("내 몸"); rule.onNodeWithText("혈중알코올농도 추정").assertExists()
        tab("달력")
        rule.onNodeWithText("이 기록 지우기").performScrollTo().performClick()
        rule.onNodeWithText("지우기").performScrollTo().performClick()
        rule.waitUntil(5000) { saved().logs.isEmpty() }
        assertTrue(saved().profile.onboarded)

        // 병 바꾸기
        tab("풍경")
        rule.onNodeWithContentDescription("병 바꾸기").performClick()
        rule.onNodeWithText("와인병").performClick(); rule.onNodeWithContentDescription("분홍 유리").performClick()
        rule.onNodeWithText("이 병에 키우기").performClick()
        rule.waitUntil(5000) { saved().profile.bottle == BottleLook(BottleStyle.WINE, Glass.PINK) }

        // 공부 하나를 마치면 새가 온다
        tab("공부")
        rule.onNodeWithText("심장").performScrollTo().performClick()
        repeat(2) { rule.onNodeWithText("다음").performClick() }
        rule.onNodeWithText("문제 풀기").performClick()
        rule.onNodeWithText("내려갔다").performScrollTo().performClick()
        rule.onNodeWithText("마치고 새 부르기").performClick()
        rule.waitUntil(5000) { saved().learned == setOf("heart") }
        rule.onNodeWithContentDescription("취한 밤 풍경, 새 1마리").assertExists()

        // 모두 지우면 처음으로 돌아간다
        rule.onNodeWithContentDescription("설정").performClick()
        rule.onNodeWithText("개인정보 처리방침").performScrollTo().performClick()
        rule.onNodeWithText("앱에 인터넷 권한이 없어", substring = true).assertExists()
        rule.onNodeWithContentDescription("뒤로").performClick()
        rule.onNodeWithText("기록 모두 지우기").performScrollTo().performClick()
        rule.onNodeWithText("모두 지우기").performClick()
        rule.onNodeWithText("마신 때를 골라 주세요").assertExists()
        rule.waitUntil(5000) { !File(rule.activity.filesDir, "malgeum.json").exists() }
    }
}
