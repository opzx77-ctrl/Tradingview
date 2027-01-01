package app.malgeum

import android.app.Application
import androidx.compose.runtime.*
import androidx.lifecycle.AndroidViewModel
import app.malgeum.core.*
import kotlinx.coroutines.*
import java.io.File

class AppViewModel(app: Application) : AndroidViewModel(app) {
    private val store = Store(File(app.filesDir, "malgeum.json"))
    // 앞서 맡긴 저장이 끝난 다음에 읽는다.
    var data by mutableStateOf(runBlocking(diskThread) { store.load() }); private set
    /** 앱을 켤 때마다 한 번 보여주는 이야기. 닫으면 null. */
    var fact by mutableStateOf<Lesson?>(Lesson.suggest(data.learned))

    fun updateProfile(p: Profile) = change(data.copy(profile = p))
    fun add(log: DrinkLog) = change(data.copy(logs = (data.logs + log).sortedBy { it.at }))
    fun remove(id: Long) = change(data.copy(logs = data.logs.filterNot { it.id == id }))
    fun learn(lesson: Lesson) { if (lesson.id !in data.learned) change(data.copy(learned = data.learned + lesson.id)) }
    fun see(stage: Stage) { if (data.seen != stage.ordinal) change(data.copy(seen = stage.ordinal)) }
    fun eraseAll() { data = AppData(); disk.launch { store.erase() } }
    fun nextFact() { fact = Lesson.suggest(data.learned, except = fact) }

    private fun change(new: AppData) {
        data = new
        disk.launch { store.save(new) }
    }

    private companion object {
        /** 화면이 닫혀도 저장은 끝까지 하도록 앱 전체가 함께 쓰는, 한 번에 하나씩만 도는 작업줄 */
        val diskThread = Dispatchers.IO.limitedParallelism(1)
        val disk = CoroutineScope(SupervisorJob() + diskThread)
    }
}
