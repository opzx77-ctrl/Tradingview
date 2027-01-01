package app.malgeum.ui

import android.provider.Settings
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.*
import androidx.compose.ui.platform.LocalContext
import app.malgeum.core.BottleLook
import kotlin.math.*

private const val HORIZON = .60f
private const val BASE = .715f

/** 풍경의 일부만 크게 보기. [zoom]은 전체 풍경 높이가 화면의 몇 배인지, [focusY]는 가운데에 올 높이, [shift]는 나무를 옆으로 옮기는 정도. */
data class Crop(val zoom: Float, val focusY: Float, val shift: Float = 0f)

/** 아래에 [panel]만큼 판이 덮을 때, 그 위에 남는 높이에 병과 나무가 다 들어오게 한다. 좁으면 나무를 글자 옆으로 비킨다. */
@Composable
fun cropAbove(full: Int, panel: Int): Crop? {
    if (panel == 0) return null
    val free = (full - panel).toFloat()
    val zoom = free / .748f / full
    val narrow = with(androidx.compose.ui.platform.LocalDensity.current) { free.toDp() }.value < 520
    return Crop(zoom, .5f / zoom, if (narrow) .20f else 0f)
}

/**
 * 풍경 그림.
 * @param liquid 병에 남은 술의 높이 0..1 (몸속 알코올과 같이 줄어든다)
 * @param dizzy 화면이 겹쳐 보이는 정도 0..1
 * @param birds 풍경에 놀러 온 새. 공부를 하나 마칠 때마다 는다.
 * @param arriving 마지막 새가 날아와 앉는 정도 0..1
 */
@Composable
fun Landscape(
    scene: Scene, modifier: Modifier = Modifier, bottle: BottleLook = BottleLook(),
    liquid: Float = 0f, dizzy: Float = 0f, birds: Int = 0, moving: Boolean = true, crop: Crop? = null, arriving: Float = 1f,
) {
    val context = LocalContext.current
    val animate = moving && remember { Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) != 0f }
    var time by remember { mutableFloatStateOf(8f) }
    if (animate) LaunchedEffect(Unit) {
        val start = withFrameNanos { it }
        while (true) withFrameNanos { time = 8f + (it - start) / 1e9f }
    }
    Canvas(modifier) {
        if (crop == null) paint(scene, time, bottle, liquid, dizzy, birds, arriving)
        else clipRect {
            val tall = size.height * crop.zoom
            val top = size.height / 2 - crop.focusY * tall
            val dx = crop.shift * size.width; val spare = abs(dx)
            inset(dx - spare, top, -dx - spare, size.height - top - tall) { paint(scene, time, bottle, liquid, dizzy, birds, arriving) }
        }
    }
}

private fun DrawScope.paint(scene: Scene, t: Float, bottle: BottleLook, liquid: Float, dizzy: Float, birds: Int, arriving: Float) {
    sky(scene, t)
    if (scene.aurora > 0f) aurora(scene.aurora, t)
    orb(scene)
    if (scene.clouds > 0f) clouds(scene, t)
    hill(scene.far, FAR, haze = scene.skyLow)
    if (scene.city > 0f) {
        // 취했을 때는 도시가 두 겹으로 흔들린다.
        val sway = sin(t * .7f) * dizzy * size.width * .035f
        if (dizzy > .02f) translate(sway + size.width * .03f * dizzy, -size.height * .006f * dizzy) { city(scene, .4f, t) }
        translate(-sway, 0f) { city(scene, 1f, t) }
    }
    hill(scene.mid, MID, sink = scene.city * .06f, haze = scene.skyLow)
    pines(scene, MID, lerp(scene.mid, scene.near, .75f), 26, .012f, 200)
    if (scene.water > 0f) water(scene, t)
    hill(scene.near, NEAR)
    pines(scene, NEAR, lerp(scene.near, scene.ground, .8f), 17, .024f, 300)
    hill(scene.ground, GROUND)
    meadow(scene, t)
    flyingBirds(scene, birds, t)
    tree(scene, bottle, t)
    val soil = if (scene.growth > .01f) scene.growth.coerceAtMost(.4f) / .4f else 0f
    drawBottle(bottle, size.width * .5f, size.height * BASE, size.height * bottleHeight, liquid, soil)
    sittingBirds(birds, t, arriving)
    particles(scene, t)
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

/** 밑이 평평한 뭉게구름. 위는 희고 아래로 갈수록 하늘에 녹는다. */
private fun DrawScope.clouds(s: Scene, t: Float) {
    val color = lerp(s.skyLow, Color.White, .62f)
    for (i in 0 until 5) {
        val w = size.width * (.20f + .17f * rnd(i, 7))
        val x = wrap(rnd(i, 5) + t * .0022f * (1 + rnd(i, 6))) * (size.width + 2 * w) - w
        val y = size.height * (.33f + .20f * rnd(i, 8))
        val puff = Path()
        for (k in 0..5) {
            val f = k / 5f
            val r = w * (.075f + .075f * sin(PI.toFloat() * (f * .86f + .07f)) * (.75f + .5f * rnd(i * 7 + k, 9)))
            puff.addOval(Rect(Offset(x + w * (.10f + .80f * f), y - r * .62f), r))
        }
        val top = y - w * .22f
        clipRect(bottom = y) { drawPath(puff, Brush.verticalGradient(0f to color, 1f to color.copy(alpha = .12f), startY = top, endY = y), alpha = s.clouds * .80f) }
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

private class Ridge(val y: Float, val amp: Float, val freq: Float, val phase: Float) {
    fun at(f: Float) = y - amp * (.6f * sin(f * freq * 2 * PI.toFloat() + phase) + .4f * sin(f * freq * 4.7f * PI.toFloat() + phase * 2.3f))
}

private val FAR = Ridge(HORIZON - .035f, .055f, 1.3f, .4f)
private val MID = Ridge(HORIZON + .005f, .035f, 2.1f, 2.2f)
private val NEAR = Ridge(HORIZON + .055f, .02f, 1.7f, 4.1f)
private val GROUND = Ridge(HORIZON + .10f, .012f, 1.1f, 1.0f)

/** [haze]를 주면 산 아래쪽이 안개에 잠긴 듯 하늘빛으로 옅어진다. */
private fun DrawScope.hill(color: Color, r: Ridge, sink: Float = 0f, haze: Color? = null) {
    val path = Path().apply {
        moveTo(0f, size.height)
        for (i in 0..48) lineTo(i / 48f * size.width, (r.at(i / 48f) + sink) * size.height)
        lineTo(size.width, size.height); close()
    }
    val top = (r.y - r.amp) * size.height
    val low = if (haze != null) lerp(color, haze, .38f) else lerp(color, Color.Black, .16f)
    drawPath(path, Brush.verticalGradient(listOf(lerp(color, Color.White, .05f), low), top, top + size.height * (if (haze != null) .15f else .26f)))
}

/** 능선 위의 침엽수. 싹이 자라는 만큼 숲도 생긴다. */
private fun DrawScope.pines(s: Scene, r: Ridge, color: Color, count: Int, tall: Float, seed: Int) {
    val amount = ((s.growth - .2f) / .5f).coerceIn(0f, 1f)
    for (i in 0 until count) {
        val grow = (amount * 1.6f - rnd(i, seed) * .6f).coerceIn(0f, 1f)
        if (grow <= 0f) continue
        val f = (i + .8f * rnd(i, seed + 1)) / count
        val h = size.height * tall * (.7f + .7f * rnd(i, seed + 2)) * grow
        val x = f * size.width; val y = r.at(f) * size.height + h * .12f
        for (k in 0..2) {
            val by = y - h * .27f * k; val half = h * (.27f - .06f * k)
            drawPath(Path().apply { moveTo(x - half, by); lineTo(x + half, by); lineTo(x, by - h * .46f); close() }, lerp(color, Color.White, s.snow * .16f * k))
        }
    }
}

/** 병 둘레의 풀과 들꽃 */
private fun DrawScope.meadow(s: Scene, t: Float) {
    val amount = ((s.growth - .05f) / .35f).coerceIn(0f, 1f) * (1f - s.snow)
    val blade = lerp(s.ground, s.leafLight, .32f)
    for (i in 0 until (70 * amount).toInt()) {
        val d = rnd(i, 400)
        val x = rnd(i, 401) * size.width; val y = size.height * (.705f + .10f * d)
        val h = size.height * (.006f + .008f * d); val lean = sin(t * 1.1f + x * .01f) * h * .22f
        for (k in -1..1) drawLine(blade, Offset(x, y), Offset(x + k * h * .4f + lean, y - h * (1f - .22f * abs(k))), h * .13f, StrokeCap.Round, alpha = .75f)
    }
    val petals = listOf(Color(0xFFFFFFFF), Color(0xFFFFD257), Color(0xFFFF9DB8), Color(0xFFB7A3F5))
    for (i in 0 until (34 * s.flowers).toInt()) {
        val d = rnd(i, 410); val x = rnd(i, 411) * size.width; val y = size.height * (.70f + .11f * d)
        val r = size.height * (.0016f + .0019f * d); val c = petals[i % 4]; val top = Offset(x + sin(t + i) * r * .5f, y - r * 5)
        drawLine(blade, Offset(x, y), top, r * .55f)
        for (k in 0..4) drawCircle(c, r, top + Offset(cos(k * 1.257f) * r * 1.25f, sin(k * 1.257f) * r * 1.25f))
        drawCircle(Color(0xFFF2A33A), r * .8f, top)
    }
}

private val feathers = listOf(Color(0xFFE2674A), Color(0xFF4C8FD6), Color(0xFFF0B23E), Color(0xFF6FB26B), Color(0xFF9B7BD0), Color(0xFFF5F2EA))

/** 앞의 여덟 마리는 땅에 앉고 나머지는 난다. */
private fun DrawScope.sittingBirds(count: Int, t: Float, arriving: Float) {
    val spots = listOf(.64f to .720f, .35f to .727f, .74f to .734f, .25f to .714f, .87f to .722f, .15f to .729f, .57f to .735f, .43f to .737f)
    for (i in 0 until count.coerceAtMost(8)) {
        val r = size.height * .0088f
        val hop = max(0f, sin(t * 2.2f + i * 2.4f) - .93f) * r * 14f
        val away = if (i == count - 1) 1f - arriving else 0f
        val fly = Offset(size.width * .7f * away, -size.height * (.30f * away + .03f * sin(away * 14f) * away))
        val c = Offset(spots[i].first * size.width, spots[i].second * size.height - r - hop) + fly
        val face = if (i % 2 == 0) -1f else 1f
        val color = feathers[i % feathers.size]
        if (away < .02f) drawOval(Color.Black, Offset(c.x - r * 1.1f, spots[i].second * size.height - r * .2f), Size(r * 2.2f, r * .5f), alpha = .2f)
        for (k in listOf(-.3f, .25f)) drawLine(Color(0xFF5A4330), c + Offset(k * r, r * .7f), c + Offset(k * r, r * 1.3f), r * .15f)
        drawPath(Path().apply { moveTo(c.x - face * r * .6f, c.y); lineTo(c.x - face * r * 2.1f, c.y - r * .55f); lineTo(c.x - face * r * 1.9f, c.y + r * .15f); close() }, lerp(color, Color.Black, .25f))
        drawOval(color, Offset(c.x - r * 1.15f, c.y - r * .85f), Size(r * 2.3f, r * 1.75f))
        drawCircle(color, r * .72f, c + Offset(face * r * .8f, -r * .8f))
        drawOval(lerp(color, Color.White, .55f), Offset(c.x + face * r * .35f - r * .55f, c.y - r * .1f), Size(r * 1.1f, r * .9f))
        drawOval(lerp(color, Color.Black, .22f), Offset(c.x - face * r * .45f - r * .7f, c.y - r * .45f), Size(r * 1.4f, r * .8f))
        if (away > .02f) { val up = sin(away * 60f); drawPath(Path().apply { moveTo(c.x - r * .5f, c.y - r * .2f); lineTo(c.x + r * .4f, c.y - r * .3f); lineTo(c.x - face * r * .5f, c.y - r * 1.9f * up); close() }, lerp(color, Color.Black, .28f)) }
        drawPath(Path().apply { moveTo(c.x + face * r * 1.4f, c.y - r * 1.05f); lineTo(c.x + face * r * 2.0f, c.y - r * .75f); lineTo(c.x + face * r * 1.4f, c.y - r * .6f); close() }, Color(0xFFF2A33A))
        drawCircle(Color(0xFF1A1A1A), r * .13f, c + Offset(face * r * .98f, -r * .92f))
    }
}

private fun DrawScope.flyingBirds(s: Scene, count: Int, t: Float) {
    for (i in 8 until count) {
        val r = size.width * (.017f + .006f * rnd(i, 501))
        val x = wrap(rnd(i, 502) + t * .012f * (1 + rnd(i, 503))) * (size.width + r * 4) - r * 2
        val y = size.height * (.34f + .14f * rnd(i, 504)) + sin(t * .8f + i) * r * .6f
        val flap = .35f + .45f * sin(t * 6f + i * 1.7f)
        drawPath(Path().apply {
            moveTo(x - r, y - r * flap); quadraticTo(x - r * .45f, y - r * (flap * .9f + .15f), x, y); quadraticTo(x + r * .45f, y - r * (flap * .9f + .15f), x + r, y - r * flap)
        }, s.ink, alpha = .7f, style = Stroke(r * .17f, cap = StrokeCap.Round))
    }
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

private const val bottleHeight = .105f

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

/** 여러 풍경(작은 그림 포함)이 한 화면에 있어도 가지를 다시 계산하지 않게 최근 것들을 기억한다. */
private val twigCache = object : LinkedHashMap<Int, List<Twig>>(32, .75f, true) {
    override fun removeEldestEntry(eldest: Map.Entry<Int, List<Twig>>) = size > 24
}

private fun DrawScope.tree(s: Scene, bottle: BottleLook, t: Float) {
    if (s.growth <= .005f) return
    val twigs = twigCache.getOrPut((s.growth * 500).roundToInt()) { twigs(s.growth) }
    val unit = size.height * .235f
    val origin = Offset(size.width * .5f, size.height * (BASE - bottleHeight * bottle.style.tall * .985f))
    // 높은 가지일수록 더 흔들린다.
    fun at(x: Float, y: Float) = Offset(origin.x + x * unit + sin(t * .9f + y * 3f) * y * y * unit * .018f, origin.y + y * unit)
    val bark = lerp(Color(0xFF4F8A4A), Color(0xFF5E4330), (s.growth * 3f).coerceAtMost(1f))
    // 가는 병 입구에서도 줄기가 삐져나오지 않는다.
    val thick = unit * (.012f + .045f * s.growth)
    for (b in twigs) {
        val w = (thick * .68f.pow(b.depth)).coerceAtLeast(size.height * .0008f)
        drawLine(bark, at(b.x, b.y), at(b.ex, b.ey), w, StrokeCap.Round)
        if (b.depth < 3 && s.growth > .3f) drawLine(lerp(bark, Color.White, .22f), at(b.x, b.y) - Offset(w * .22f, 0f), at(b.ex, b.ey) - Offset(w * .22f, 0f), w * .22f, StrokeCap.Round)
    }
    if (s.growth < .3f) {
        // 어린 싹은 잎 두 장
        val r = unit * (.034f + .03f * s.growth)
        for (b in twigs) for (side in listOf(-1f, 1f)) {
            val p = at(b.ex, b.ey)
            rotate(side * 58f, p) {
                drawPath(Path().apply { moveTo(p.x, p.y); cubicTo(p.x - r * .9f, p.y - r * .8f, p.x - r * .5f, p.y - r * 2f, p.x, p.y - r * 2.4f); cubicTo(p.x + r * .5f, p.y - r * 2f, p.x + r * .9f, p.y - r * .8f, p.x, p.y) }, if (side < 0) s.leaf else s.leafLight)
                drawLine(lerp(s.leaf, Color.White, .4f), p, Offset(p.x, p.y - r * 1.8f), r * .09f)
            }
        }
        return
    }
    val tips = twigs.filter { it.depth >= if (s.growth > .7f) 3 else 2 }
    val r = unit * (.040f + .030f * s.growth)
    // 그늘, 잎, 햇빛 순으로 겹쳐 칠해 한 덩어리로 보이게 한다.
    val shade = lerp(s.leaf, lerp(Color(0xFF16323A), s.near, .4f), if (s.snow > .5f) .22f else .34f)
    for (b in tips) drawCircle(shade, r * (1.35f + .3f * rnd(b.id, 31)), at(b.ex, b.ey) + Offset(r * .12f, r * .42f))
    for (b in tips) drawCircle(s.leaf, r * (1.05f + .35f * rnd(b.id, 32)), at(b.ex, b.ey) - Offset(0f, r * .1f))
    // 해가 오른쪽 위에 있다.
    for (b in tips) if (rnd(b.id, 33) > .30f) drawCircle(lerp(s.leaf, s.leafLight, .55f), r * (.55f + .3f * rnd(b.id, 34)), at(b.ex, b.ey) + Offset(r * .30f, -r * .55f))
    for (b in tips) if (rnd(b.id, 35) > .52f) drawCircle(s.leafLight, r * (.26f + .2f * rnd(b.id, 36)), at(b.ex, b.ey) + Offset(r * .55f, -r * .80f))
    if (s.blossom > 0f) for (b in tips) for (k in 0..2) {
        val p = at(b.ex, b.ey) + Offset((rnd(b.id, 40 + k) - .5f) * r * 3f, (rnd(b.id, 50 + k) - .62f) * r * 2.6f)
        val pr = r * (.20f + .12f * rnd(b.id, 60 + k)); val c = if (k == 1) Color.White else Color(0xFFFFB3C9)
        for (q in 0..4) drawCircle(c, pr, p + Offset(cos(q * 1.257f) * pr, sin(q * 1.257f) * pr), alpha = s.blossom)
        drawCircle(Color(0xFFF0798F), pr * .5f, p, alpha = s.blossom)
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
