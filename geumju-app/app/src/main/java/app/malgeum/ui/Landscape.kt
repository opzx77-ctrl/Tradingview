package app.malgeum.ui

import android.provider.Settings
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.*
import androidx.compose.ui.platform.LocalContext
import kotlin.math.*

private const val HORIZON = .60f
private const val BASE = .715f

/**
 * 풍경 그림.
 * @param liquid 병에 남은 술의 높이 0..1 (몸속 알코올과 같이 줄어든다)
 * @param dizzy 화면이 겹쳐 보이는 정도 0..1
 */
@Composable
fun Landscape(scene: Scene, modifier: Modifier = Modifier, liquid: Float = 0f, dizzy: Float = 0f, moving: Boolean = true) {
    val context = LocalContext.current
    val animate = moving && remember { Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) != 0f }
    var time by remember { mutableFloatStateOf(8f) }
    if (animate) LaunchedEffect(Unit) {
        val start = withFrameNanos { it }
        while (true) withFrameNanos { time = 8f + (it - start) / 1e9f }
    }
    Canvas(modifier) {
        val t = time
        sky(scene, t)
        if (scene.aurora > 0f) aurora(scene.aurora, t)
        orb(scene)
        if (scene.clouds > 0f) clouds(scene, t)
        hill(scene.far, HORIZON - .035f, .055f, 1.3f, .4f)
        if (scene.city > 0f) {
            // 취했을 때는 도시가 두 겹으로 흔들린다.
            val sway = sin(t * .7f) * dizzy * size.width * .035f
            if (dizzy > .02f) translate(sway + size.width * .03f * dizzy, -size.height * .006f * dizzy) { city(scene, .4f, t) }
            translate(-sway, 0f) { city(scene, 1f, t) }
        }
        hill(scene.mid, HORIZON + .005f, .035f, 2.1f, 2.2f, sink = scene.city * .06f)
        if (scene.water > 0f) water(scene, t)
        hill(scene.near, HORIZON + .055f, .02f, 1.7f, 4.1f)
        hill(scene.ground, HORIZON + .10f, .012f, 1.1f, 1.0f)
        tree(scene, t)
        bottle(scene, liquid)
        particles(scene, t)
    }
}

/** 0..1 사이의 고정된 난수. 매 프레임 같은 값이 나와야 그림이 튀지 않는다. */
private fun rnd(i: Int, k: Int = 0): Float {
    val x = sin(i * 127.1 + k * 311.7) * 43758.5453
    return (x - floor(x)).toFloat()
}

private fun wrap(x: Float) = x - floor(x)

private fun DrawScope.sky(s: Scene, t: Float) {
    drawRect(Brush.verticalGradient(0f to s.skyTop, .34f to s.skyMid, HORIZON + .03f to s.skyLow, 1f to s.skyLow))
    if (s.stars > 0f) for (i in 0 until 90) {
        val twinkle = .55f + .45f * sin(t * (.6f + rnd(i, 3)) + i)
        drawCircle(Color.White, size.width * (.0012f + .0022f * rnd(i, 2)), Offset(rnd(i) * size.width, rnd(i, 1) * HORIZON * .85f * size.height), alpha = s.stars * twinkle * .9f)
    }
}

private fun DrawScope.orb(s: Scene) {
    val p = Offset(size.width * .78f, size.height * s.orbY)
    val r = size.width * .062f
    drawCircle(Brush.radialGradient(listOf(.5f, .33f, .19f, .09f, .03f, 0f).map { s.orb.copy(alpha = it) }, p, r * 6f), r * 6f, p)
    drawCircle(s.orb, r, p)
}

private fun DrawScope.clouds(s: Scene, t: Float) {
    val color = lerp(s.skyLow, Color.White, .45f)
    for (i in 0 until 5) {
        val w = size.width * (.22f + .2f * rnd(i, 7))
        val x = wrap(rnd(i, 5) + t * .0022f * (1 + rnd(i, 6))) * (size.width + 2 * w) - w
        val y = size.height * (.33f + .20f * rnd(i, 8))
        val a = s.clouds * .42f
        drawOval(color, Offset(x, y), Size(w, w * .12f), alpha = a)
        drawOval(color, Offset(x + w * .18f, y - w * .07f), Size(w * .5f, w * .16f), alpha = a)
        drawOval(color, Offset(x + w * .42f, y - w * .035f), Size(w * .38f, w * .12f), alpha = a)
    }
}

private fun DrawScope.aurora(amount: Float, t: Float) {
    val colors = listOf(Color(0xFF6BF2B0), Color(0xFF58D7E8), Color(0xFFB58CFF))
    val top = Path()
    for (band in 0..2) {
        top.reset()
        val base = size.height * (.36f - band * .06f)
        val tall = size.height * (.24f - band * .03f)
        fun y(f: Float) = base + size.height * (.045f * sin(f * 5f + t * .23f + band * 1.7f) + .02f * sin(f * 11f - t * .31f + band))
        val n = 40
        for (i in 0..n) { val f = i / n.toFloat(); if (i == 0) top.moveTo(0f, y(f)) else top.lineTo(f * size.width, y(f)) }
        for (i in n downTo 0) { val f = i / n.toFloat(); top.lineTo(f * size.width, y(f) - tall * (.7f + .3f * sin(f * 9f + t * .4f + band))) }
        top.close()
        drawPath(top, Brush.verticalGradient(0f to Color.Transparent, .75f to colors[band].copy(alpha = .34f * amount), 1f to colors[band].copy(alpha = .05f * amount), startY = base - tall, endY = base + size.height * .06f))
    }
}

private fun DrawScope.hill(color: Color, y: Float, amp: Float, freq: Float, phase: Float, sink: Float = 0f) {
    val path = Path().apply {
        moveTo(0f, size.height)
        val n = 48
        for (i in 0..n) {
            val f = i / n.toFloat()
            val v = y + sink - amp * (.6f * sin(f * freq * 2 * PI.toFloat() + phase) + .4f * sin(f * freq * 4.7f * PI.toFloat() + phase * 2.3f))
            lineTo(f * size.width, v * size.height)
        }
        lineTo(size.width, size.height); close()
    }
    drawPath(path, color)
}

private val neon = listOf(Color(0xFFFF4F8B), Color(0xFFFFC145), Color(0xFF49E0D2), Color(0xFFFF7A3D), Color(0xFF9C7BFF))

/** 날이 갈수록 건물은 낮아지며 산빛에 묻히고 불빛은 꺼진다. */
private fun DrawScope.city(s: Scene, ghost: Float, t: Float) {
    val alpha = s.city * ghost
    val solid = (s.city * 6f).coerceAtMost(1f) * ghost
    val wall = lerp(s.far, Color(0xFF130F24), s.city)
    val w = size.width / 9
    val floor = size.height * (HORIZON + .07f)
    for (i in -1..9) {
        val h = size.height * (.10f + .15f * rnd(i + 20)) * (.55f + .45f * s.city)
        val x = i * w + w * .1f * rnd(i + 20, 1)
        val bw = w * (.82f + .2f * rnd(i + 20, 2))
        drawRect(wall, Offset(x, floor - h), Size(bw, h), alpha = solid)
        // 창문
        val cell = bw / 4.4f
        for (r in 0 until (h / cell / 1.25f).toInt()) for (c in 0..2) if (rnd(i * 31 + r * 7 + c, 3) > .68f)
            drawRect(Color(0xFFFFD98A), Offset(x + cell * (.7f + c), floor - h + cell * (.7f + r * 1.25f)), Size(cell * .5f, cell * .6f), alpha = alpha * .75f)
        // 간판
        val color = neon[abs(i * 3 + 1) % neon.size]
        val blink = if (i % 4 == 1) .65f + .35f * sin(t * 5f + i) else 1f
        val sign = Rect(Offset(x + bw * .68f, floor - h * .72f), Size(bw * .3f, h * .42f))
        drawRoundRect(color, sign.topLeft - Offset(bw * .16f, bw * .16f), Size(sign.width + bw * .32f, sign.height + bw * .32f), CornerRadius(bw * .2f), alpha = alpha * .22f * blink)
        drawRoundRect(color, sign.topLeft, sign.size, CornerRadius(bw * .06f), alpha = alpha * .9f * blink)
        for (k in 0..2) drawRect(Color(0xFF241536), Offset(sign.left + sign.width * .27f, sign.top + sign.height * (.13f + k * .28f)), Size(sign.width * .46f, sign.height * .17f), alpha = alpha * .55f)
    }
}

private fun DrawScope.water(s: Scene, t: Float) {
    val top = size.height * (HORIZON + .012f)
    val h = size.height * .11f
    val a = s.water
    drawRect(Brush.verticalGradient(listOf(lerp(s.skyLow, Color.White, .1f), lerp(s.skyMid, s.skyTop, .5f)), top, top + h), Offset(0f, top), Size(size.width, h), alpha = a)
    for (i in 0 until 34) {
        val f = rnd(i, 11)
        val y = top + h * f
        val spread = size.width * (.05f + .22f * f)
        val x = size.width * .78f + (rnd(i, 12) - .5f) * 2 * spread
        val len = size.width * (.02f + .07f * f) * (.6f + .4f * sin(t * 1.4f + i))
        drawLine(s.orb, Offset(x - len, y), Offset(x + len, y), size.height * .0016f, StrokeCap.Round, alpha = a * .65f)
    }
}

private val bottleHeight = .105f

private fun DrawScope.bottle(s: Scene, liquid: Float) {
    val h = size.height * bottleHeight; val w = h * .30f
    val cx = size.width * .5f; val bottom = size.height * BASE
    val glass = Path().apply {
        moveTo(cx - w * .5f, bottom - h * .06f)
        quadraticTo(cx - w * .5f, bottom, cx - w * .36f, bottom)
        lineTo(cx + w * .36f, bottom)
        quadraticTo(cx + w * .5f, bottom, cx + w * .5f, bottom - h * .06f)
        lineTo(cx + w * .5f, bottom - h * .52f)
        cubicTo(cx + w * .5f, bottom - h * .68f, cx + w * .19f, bottom - h * .68f, cx + w * .18f, bottom - h * .82f)
        lineTo(cx + w * .18f, bottom - h)
        lineTo(cx - w * .18f, bottom - h)
        lineTo(cx - w * .18f, bottom - h * .82f)
        cubicTo(cx - w * .19f, bottom - h * .68f, cx - w * .5f, bottom - h * .68f, cx - w * .5f, bottom - h * .52f)
        close()
    }
    drawOval(Color.Black, Offset(cx - w * .85f, bottom - h * .035f), Size(w * 1.7f, h * .085f), alpha = .22f)
    drawPath(glass, Color(0xFF2FA36F), alpha = .5f)
    clipPath(glass) {
        if (liquid > .01f) {
            val top = bottom - h * (.08f + .72f * liquid.coerceIn(0f, 1f))
            drawRect(Color(0xFFDDF7E6), Offset(cx - w, top), Size(w * 2, bottom - top), alpha = .55f)
            drawRect(Color.White, Offset(cx - w, top), Size(w * 2, h * .012f), alpha = .8f)
        }
        if (s.growth > .01f) {
            // 뿌리와 흙
            val g = s.growth.coerceAtMost(.4f) / .4f
            drawRect(Color(0xFF4A3426), Offset(cx - w, bottom - h * .2f * g), Size(w * 2, h * .2f * g), alpha = .85f)
            for (i in -2..2) drawLine(Color(0xFFE6DDC4), Offset(cx, bottom - h * .62f), Offset(cx + i * w * .17f, bottom - h * (.62f - .5f * g)), w * .035f, StrokeCap.Round, alpha = .7f * g)
        }
    }
    drawPath(glass, Color(0xFF0E5E40), style = Stroke(w * .055f), alpha = .8f)
    drawRoundRect(Color(0xFFF3F1E4), Offset(cx - w * .5f, bottom - h * .42f), Size(w, h * .24f), alpha = .92f)
    // 라벨: 작은 해
    drawCircle(Color(0xFFE9A23B), w * .16f, Offset(cx, bottom - h * .30f))
    drawLine(Color.White, Offset(cx - w * .33f, bottom - h * .12f), Offset(cx - w * .33f, bottom - h * .5f), w * .06f, StrokeCap.Round, alpha = .45f)
}

private class Twig(val x: Float, val y: Float, val ex: Float, val ey: Float, val depth: Int, val id: Int)

/** 병 입구를 (0,0), 나무 키를 약 1로 두고 미리 만든 가지들 */
private fun twigs(growth: Float): List<Twig> {
    val out = ArrayList<Twig>()
    val levels = growth * 7f
    fun grow(x: Float, y: Float, angle: Float, len: Float, depth: Int, id: Int) {
        val local = (levels - depth * .95f + .35f).coerceIn(0f, 1f)
        if (local <= .02f || depth > 6) return
        val l = len * local
        val ex = x + sin(angle) * l; val ey = y - cos(angle) * l
        out += Twig(x, y, ex, ey, depth, id)
        if (local < .55f) return
        val spread = (.42f + .2f * rnd(id, 21)) * .9f.pow(depth)
        // 가지가 처지지 않고 위를 향하도록 각도를 조금씩 세운다.
        val up = angle * .82f
        grow(ex, ey, up - spread, len * (.76f + .1f * rnd(id, 22)), depth + 1, id * 2)
        grow(ex, ey, up + spread * (.8f + .4f * rnd(id, 23)), len * (.74f + .1f * rnd(id, 24)), depth + 1, id * 2 + 1)
    }
    if (growth > .005f) grow(0f, 0f, .03f, .12f + .13f * growth, 0, 1)
    return out
}

private var cachedGrowth = -1f
private var cachedTwigs: List<Twig> = emptyList()

private fun DrawScope.tree(s: Scene, t: Float) {
    if (s.growth <= .005f) return
    if (s.growth != cachedGrowth) { cachedTwigs = twigs(s.growth); cachedGrowth = s.growth }
    val unit = size.height * .235f
    val origin = Offset(size.width * .5f, size.height * (BASE - bottleHeight))
    // 높은 가지일수록 더 흔들린다.
    fun at(x: Float, y: Float) = Offset(origin.x + x * unit + sin(t * .9f + y * 3f) * y * y * unit * .018f, origin.y + y * unit)
    val bark = lerp(Color(0xFF4F8A4A), Color(0xFF5A3F2C), (s.growth * 3f).coerceAtMost(1f))
    val thick = unit * (.012f + .055f * s.growth)
    for (b in cachedTwigs) drawLine(bark, at(b.x, b.y), at(b.ex, b.ey), (thick * .66f.pow(b.depth)).coerceAtLeast(1.5f), StrokeCap.Round)
    val leafR = unit * (.030f + .032f * s.growth)
    for (b in cachedTwigs) if (b.depth >= (if (s.growth > .7f) 3 else 2) || s.growth < .3f) {
        val p = at(b.ex, b.ey)
        val tone = rnd(b.id, 31)
        if (s.growth < .3f) {
            // 어린 싹은 잎 두 장
            for (side in listOf(-1f, 1f)) rotate(side * 58f, p) {
                drawOval(if (side < 0) s.leaf else s.leafLight, Offset(p.x - leafR * .45f, p.y - leafR * 2f), Size(leafR * .9f, leafR * 2f))
            }
            continue
        }
        drawCircle(s.leaf, leafR * (.9f + .5f * tone), p, alpha = .82f)
        drawCircle(lerp(s.leaf, s.leafLight, .35f + .65f * tone), leafR * .7f, p + Offset(-leafR * .35f, -leafR * .4f), alpha = .9f)
        if (s.blossom > 0f) for (k in 0..2) {
            val o = Offset((rnd(b.id, 40 + k) - .5f) * leafR * 2.6f, (rnd(b.id, 50 + k) - .5f) * leafR * 2.6f)
            drawCircle(if (k == 1) Color.White else Color(0xFFFFB3C9), leafR * (.42f + .3f * rnd(b.id, 60 + k)), p + o, alpha = s.blossom * .95f)
        }
    }
}

private fun DrawScope.particles(s: Scene, t: Float) {
    val w = size.width; val h = size.height
    if (s.rain > 0f) for (i in 0 until (110 * s.rain).toInt()) {
        val y = wrap(rnd(i, 70) + t * (1.1f + .5f * rnd(i, 71)))
        val p = Offset(wrap(rnd(i, 72) - y * .05f) * w, y * h)
        drawLine(Color(0xFFCFD8FF), p, p + Offset(-w * .006f, h * .022f), w * .0025f, alpha = .32f)
    }
    if (s.petals > 0f) drift(26, s.petals, t, .045f) { i, p ->
        rotate(t * 50 * (rnd(i, 81) - .3f) + i * 40, p) { drawOval(if (i % 3 == 0) Color.White else Color(0xFFFFB9CD), p, Size(w * .019f, w * .012f), alpha = .95f) }
    }
    if (s.leaves > 0f) drift(24, s.leaves, t, .055f) { i, p ->
        rotate(t * 70 * (rnd(i, 82) - .4f) + i * 40, p) { drawOval(listOf(Color(0xFFE2572B), Color(0xFFF2A33A), Color(0xFFB8381E))[i % 3], p, Size(w * .026f, w * .015f)) }
    }
    if (s.snow > 0f) drift(80, s.snow, t, .05f) { i, p -> drawCircle(Color.White, w * (.003f + .006f * rnd(i, 83)), p, alpha = .9f) }
    if (s.fireflies > 0f) for (i in 0 until (22 * s.fireflies).toInt()) {
        val p = Offset(w * wrap(rnd(i, 90) + .02f * sin(t * .4f + i)), h * (.52f + .24f * rnd(i, 91) + .012f * sin(t * .8f + i * 2)))
        val a = (.5f + .5f * sin(t * 1.5f + i * 1.9f)).pow(2)
        drawCircle(Color(0xFFFFE88A), w * .014f, p, alpha = a * .2f)
        drawCircle(Color(0xFFFFF3B8), w * .0045f, p, alpha = a)
    }
}

private inline fun DrawScope.drift(count: Int, amount: Float, t: Float, speed: Float, draw: DrawScope.(Int, Offset) -> Unit) {
    for (i in 0 until (count * amount).toInt()) {
        val y = wrap(rnd(i, 100) + t * speed * (.6f + .8f * rnd(i, 101)))
        val x = wrap(rnd(i, 102) + .05f * sin(t * .6f + i) - y * .15f)
        draw(i, Offset(x * size.width, y * size.height))
    }
}
