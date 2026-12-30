package app.malgeum

import android.util.Log
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import app.malgeum.core.DrinkType
import app.malgeum.vision.BottleRecognizer
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File

/**
 * 실제 기기에서 사진 인식을 확인한다.
 * app/src/androidTest/assets/photos 에 '이름_소주2_맥주1.jpg'처럼 정답을 적은 사진을 넣고 돌린다.
 */
@RunWith(AndroidJUnit4::class)
class RecognizerTest {
    @Test fun photos() = runBlocking {
        val inst = InstrumentationRegistry.getInstrumentation()
        val names = inst.context.assets.list("photos").orEmpty()
        assumeTrue("시험할 사진이 없음", names.isNotEmpty())
        val wrong = names.mapNotNull { name ->
            val f = File(inst.targetContext.cacheDir, "t.jpg")
            inst.context.assets.open("photos/$name").use { i -> f.outputStream().use(i::copyTo) }
            val start = System.currentTimeMillis()
            val got = BottleRecognizer.find(inst.targetContext, BottleRecognizer.loadPhoto(inst.targetContext, android.net.Uri.fromFile(f)))
                .mapNotNull { it.type }.groupingBy { it }.eachCount()
            val want = DrinkType.entries.mapNotNull { t -> Regex("${t.label}(\\d+)").find(name)?.let { t to it.groupValues[1].toInt() } }.toMap()
            Log.i("RecognizerTest", "$name want=$want got=$got ${System.currentTimeMillis() - start}ms")
            if (got == want) null else "$name: 정답 $want, 결과 $got"
        }
        assertEquals("틀린 사진", emptyList<String>(), wrong)
    }
}
