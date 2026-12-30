package app.malgeum

import androidx.test.ext.junit.runners.AndroidJUnit4
import app.malgeum.core.*
import org.junit.Assert.*
import org.junit.*
import org.junit.rules.TemporaryFolder
import org.junit.runner.RunWith
import java.io.File

@RunWith(AndroidJUnit4::class)
class StoreTest {
    @get:Rule val dir = TemporaryFolder()

    @Test fun `저장한 그대로 읽는다`() {
        val f = File(dir.root, "a.json")
        val d = AppData(Profile(Sex.FEMALE, 52, 123, 30_000, true), listOf(DrinkLog(1, 456, mapOf(DrinkType.SOJU to 1.5, DrinkType.WINE to 2.0), 3)))
        Store(f).save(d)
        assertEquals(d, Store(f).load())
    }

    @Test fun `파일이 없으면 빈 상태, 깨졌으면 원본을 남긴다`() {
        val f = File(dir.root, "a.json")
        assertEquals(AppData(), Store(f).load())
        f.writeText("{깨짐")
        assertEquals(AppData(), Store(f).load())
        assertEquals("{깨짐", File(dir.root, "a.json.broken").readText())
    }
}
