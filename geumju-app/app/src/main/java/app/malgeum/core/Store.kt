package app.malgeum.core

import android.util.AtomicFile
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/** 기록을 JSON 파일 하나로 저장한다. AtomicFile 덕분에 저장 도중 꺼져도 이전 기록은 남는다. */
class Store(private val file: File) {
    private val atomic = AtomicFile(file)

    fun load(): AppData {
        val text = try { atomic.readFully().decodeToString() } catch (_: java.io.FileNotFoundException) { return AppData() }
        return try { decode(text) } catch (_: org.json.JSONException) {
            // 읽을 수 없는 파일은 덮어쓰지 않고 옆에 남겨 둔다.
            file.copyTo(File(file.parentFile, file.name + ".broken"), overwrite = true)
            AppData()
        }
    }

    fun save(data: AppData) {
        val out = atomic.startWrite()
        try { out.write(encode(data).encodeToByteArray()); atomic.finishWrite(out) }
        catch (e: java.io.IOException) { atomic.failWrite(out); throw e }
    }

    fun erase() { atomic.delete(); File(file.parentFile, file.name + ".broken").delete() }

    companion object {
        fun encode(d: AppData): String = JSONObject().apply {
            put("version", 1)
            put("profile", JSONObject().apply {
                put("sex", d.profile.sex.name); put("weightKg", d.profile.weightKg)
                put("startAt", d.profile.startAt); put("weeklySpend", d.profile.weeklySpend)
                put("onboarded", d.profile.onboarded)
                put("bottle", d.profile.bottle.style.name); put("glass", d.profile.bottle.glass.name)
            })
            put("seen", d.seen)
            put("learned", JSONArray(d.learned.toList()))
            put("logs", JSONArray().apply {
                d.logs.forEach { l ->
                    put(JSONObject().apply {
                        put("id", l.id); put("at", l.at); put("people", l.people)
                        put("bottles", JSONObject().apply { l.bottles.forEach { (t, n) -> put(t.name, n) } })
                    })
                }
            })
        }.toString()

        fun decode(text: String): AppData {
            val o = JSONObject(text)
            val p = o.getJSONObject("profile")
            val a = o.getJSONArray("logs")
            val style = BottleStyle.entries.firstOrNull { it.name == p.optString("bottle") } ?: BottleStyle.SOJU
            val learned = o.optJSONArray("learned") ?: JSONArray()
            return AppData(
                Profile(
                    sex = Sex.entries.firstOrNull { it.name == p.optString("sex") } ?: Sex.MALE,
                    weightKg = p.optInt("weightKg", 70), startAt = p.optLong("startAt"),
                    weeklySpend = p.optInt("weeklySpend", 50_000), onboarded = p.optBoolean("onboarded"),
                    bottle = BottleLook(style, Glass.entries.firstOrNull { it.name == p.optString("glass") } ?: style.glass),
                ),
                (0 until a.length()).map { i ->
                    val l = a.getJSONObject(i)
                    val b = l.getJSONObject("bottles")
                    DrinkLog(l.getLong("id"), l.getLong("at"),
                        DrinkType.entries.filter { b.has(it.name) }.associateWith { b.getDouble(it.name) },
                        l.optInt("people", 1).coerceAtLeast(1))
                },
                (0 until learned.length()).map { learned.getString(it) }.toSet(),
                o.optInt("seen", -1),
            )
        }
    }
}
