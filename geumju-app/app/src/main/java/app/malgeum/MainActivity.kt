package app.malgeum

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import app.malgeum.ui.App
import app.malgeum.ui.MalgeumTheme

class MainActivity : ComponentActivity() {
    private val model: AppViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        setContent {
            MalgeumTheme {
                App(
                    data = model.data, fact = model.fact,
                    onProfile = model::updateProfile, onAdd = model::add, onRemove = model::remove,
                    onLearn = model::learn, onNextFact = model::nextFact, onCloseFact = { model.fact = null },
                    onSeen = model::see, onErase = model::eraseAll,
                )
            }
        }
    }
}
