package app.malgeum.ui

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.util.lerp
import app.malgeum.core.Stage

/** 풍경 한 장을 이루는 값들. 두 풍경 사이는 값을 섞어서 매일 조금씩 달라진다. */
data class Scene(
    val skyTop: Color, val skyMid: Color, val skyLow: Color,
    val orb: Color, val orbY: Float,
    val far: Color, val mid: Color, val near: Color, val ground: Color,
    val leaf: Color, val leafLight: Color,
    val growth: Float,
    val stars: Float = 0f, val city: Float = 0f, val rain: Float = 0f, val water: Float = 0f,
    val blossom: Float = 0f, val petals: Float = 0f, val fireflies: Float = 0f, val leaves: Float = 0f,
    val snow: Float = 0f, val aurora: Float = 0f, val clouds: Float = 0f,
    val flowers: Float = 0f,
) {
    /** 하늘 위 글자색. 중간 밝기에서도 읽히도록 섞지 않고 둘 중 하나를 고른다. */
    val ink: Color get() = inkOn(lerp(skyTop, skyMid, .5f))

    /** 풍경 위에 얹는 판의 색. 땅 색을 어둡게 눌러 계절마다 어울리게 한다. */
    val panel: Color get() = lerp(lerp(ground, skyTop, .25f), Color(0xFF07100F), .74f)
}

fun inkOn(back: Color) = if (back.luminance() > .24f) Color(0xFF10241F) else Color.White

fun mix(a: Scene, b: Scene, t: Float) = Scene(
    lerp(a.skyTop, b.skyTop, t), lerp(a.skyMid, b.skyMid, t), lerp(a.skyLow, b.skyLow, t),
    lerp(a.orb, b.orb, t), lerp(a.orbY, b.orbY, t),
    lerp(a.far, b.far, t), lerp(a.mid, b.mid, t), lerp(a.near, b.near, t), lerp(a.ground, b.ground, t),
    lerp(a.leaf, b.leaf, t), lerp(a.leafLight, b.leafLight, t), lerp(a.growth, b.growth, t),
    lerp(a.stars, b.stars, t), lerp(a.city, b.city, t), lerp(a.rain, b.rain, t), lerp(a.water, b.water, t),
    lerp(a.blossom, b.blossom, t), lerp(a.petals, b.petals, t), lerp(a.fireflies, b.fireflies, t), lerp(a.leaves, b.leaves, t),
    lerp(a.snow, b.snow, t), lerp(a.aurora, b.aurora, t), lerp(a.clouds, b.clouds, t),
    lerp(a.flowers, b.flowers, t),
)

private fun c(v: Long) = Color(0xFF000000 or v)

val Stage.scene: Scene
    get() = when (this) {
        Stage.NIGHT -> Scene(c(0x17122E), c(0x35204F), c(0x6E3560), c(0xE9C7D8), .20f, c(0x2B2147), c(0x221A3A), c(0x1A1430), c(0x120E22), c(0x3E8A56), c(0x5FB070), 0f, city = 1f, rain = 1f)
        Stage.AFTER_RAIN -> Scene(c(0x1C2A4A), c(0x3C5478), c(0x8A93A8), c(0xF1EBDD), .24f, c(0x4A5F7E), c(0x33465F), c(0x263748), c(0x1D2B35), c(0x4C9A5E), c(0x7CC47F), .10f, stars = .7f, city = .45f, clouds = .5f)
        Stage.FIRST_LIGHT -> Scene(c(0x34507F), c(0xB98A9A), c(0xFFC08A), c(0xFFE3A8), .56f, c(0x7D7396), c(0x5B5F78), c(0x3F5454), c(0x2F443B), c(0x4E9F57), c(0x8ACB7B), .24f, stars = .2f, city = .12f, clouds = .7f)
        Stage.MORNING -> Scene(c(0x6DB6E3), c(0xA9D8EE), c(0xFCEBC4), c(0xFFF3C4), .22f, c(0x9CC3D3), c(0x77AAA5), c(0x5B9570), c(0x4A8256), c(0x4DA353), c(0x90D07A), .42f, clouds = 1f, flowers = .3f)
        Stage.BLOSSOM -> Scene(c(0x8CC7EA), c(0xC6E2EE), c(0xFBE0E3), c(0xFFF8DE), .20f, c(0xB3CBDC), c(0x9FC3A2), c(0x8ABF7B), c(0x74A85F), c(0x7DBB62), c(0xB5DD8B), .62f, blossom = 1f, petals = 1f, clouds = .8f, flowers = 1f)
        Stage.SUMMER -> Scene(c(0x2F93C9), c(0x7CC7DF), c(0xD5F0DC), c(0xFFFBE0), .16f, c(0x6FA9B3), c(0x3F8F72), c(0x2C7A4C), c(0x1F6339), c(0x23813F), c(0x5DB551), .85f, clouds = 1f, flowers = .7f)
        Stage.SUNSET -> Scene(c(0x4A3F7F), c(0xE0705F), c(0xFFC36B), c(0xFFE9A6), .54f, c(0x7C5478), c(0x5E4668), c(0x3D3F4E), c(0x2C3A38), c(0x2F7043), c(0x7FA04E), .92f, water = 1f, fireflies = .5f, clouds = .6f)
        Stage.AUTUMN -> Scene(c(0x5E9CC7), c(0xB5D3DA), c(0xF8E2B8), c(0xFFF2C9), .20f, c(0xB98B78), c(0xC06A3C), c(0x9A4B2A), c(0x7A4A2A), c(0xC9481F), c(0xF0A02F), 1f, leaves = 1f, clouds = .5f)
        Stage.SNOW -> Scene(c(0x8FA6BD), c(0xC4D2DE), c(0xEEF1F3), c(0xFFFFFF), .22f, c(0xB4C4D3), c(0xCBD8E2), c(0xDEE8EE), c(0xF1F6F8), c(0xD9E6EC), c(0xFFFFFF), 1f, snow = 1f, clouds = .8f)
        Stage.AURORA -> Scene(c(0x0A1230), c(0x123A55), c(0x2C7A78), c(0xF5F3E4), .15f, c(0x1F4A5E), c(0x16394A), c(0x102C38), c(0x0C212A), c(0x1F8A62), c(0x6FE0A8), 1f, stars = 1f, aurora = 1f, fireflies = 1f, water = .7f)
    }

/** 금주한 시간에 맞는 풍경 */
fun sceneFor(elapsed: Long): Scene {
    val s = Stage.of(elapsed)
    val n = s.next ?: return s.scene
    return mix(s.scene, n.scene, Stage.progress(elapsed))
}
