package app.malgeum

import android.app.Application
import androidx.compose.runtime.*
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import app.malgeum.core.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.io.File

class AppViewModel(app: Application) : AndroidViewModel(app) {
    private val store = Store(File(app.filesDir, "malgeum.json"))
    private val disk = Dispatchers.IO.limitedParallelism(1)

    var data by mutableStateOf(store.load()); private set
    /** 앱을 켤 때마다 한 번 보여주는 이야기. 닫으면 null. */
    var fact by mutableStateOf<Fact?>(FACTS.random())

    fun updateProfile(p: Profile) = change(data.copy(profile = p))
    fun add(log: DrinkLog) = change(data.copy(logs = (data.logs + log).sortedBy { it.at }))
    fun remove(id: Long) = change(data.copy(logs = data.logs.filterNot { it.id == id }))
    fun nextFact() { fact = FACTS.filter { it != fact }.random() }

    private fun change(new: AppData) {
        data = new
        viewModelScope.launch(disk) { store.save(new) }
    }
}
