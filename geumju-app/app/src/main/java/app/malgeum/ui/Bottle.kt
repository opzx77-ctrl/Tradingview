package app.malgeum.ui

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.*
import app.malgeum.core.*

val Glass.color: Color
    get() = when (this) {
        Glass.GREEN -> Color(0xFF23A06A); Glass.BROWN -> Color(0xFF9A5521); Glass.OLIVE -> Color(0xFF3E5A2E)
        Glass.CLEAR -> Color(0xFFBFDDE2); Glass.BLUE -> Color(0xFF3B8FD0); Glass.PINK -> Color(0xFFE98BA6); Glass.WHITE -> Color(0xFFF4F1E8)
    }

/** 도자기와 캔은 속이 비치지 않는다. */
private fun opaque(look: BottleLook) = look.glass == Glass.WHITE || look.style == BottleStyle.CAN

val DrinkType.look: BottleLook
    get() = when (this) {
        DrinkType.SOJU -> BottleLook(BottleStyle.SOJU, Glass.GREEN); DrinkType.BEER -> BottleLook(BottleStyle.BEER, Glass.BROWN)
        DrinkType.WINE -> BottleLook(BottleStyle.WINE, Glass.OLIVE); DrinkType.MAKGEOLLI -> BottleLook(BottleStyle.MAKGEOLLI, Glass.WHITE)
        DrinkType.SPIRIT -> BottleLook(BottleStyle.WHISKY, Glass.BROWN)
    }

/** 키에 대한 비율. 소주병을 1로 둔다. */
val BottleStyle.tall: Float
    get() = when (this) {
        BottleStyle.SOJU -> 1f; BottleStyle.BEER -> 1.02f; BottleStyle.WINE -> 1.16f; BottleStyle.CHAMPAGNE -> 1.14f
        BottleStyle.MAKGEOLLI -> .98f; BottleStyle.WHISKY -> .88f; BottleStyle.GOURD -> .94f; BottleStyle.CAN -> .62f
    }

/** 오른쪽 윤곽을 바닥에서 입구까지: 시작 (x, y) 다음 (조절점1, 조절점2, 끝점). 단위는 병 높이, y는 위로 갈수록 커진다. */
private class Outline(val x: Float, val y: Float, vararg val c: Float)

private fun line(x0: Float, y0: Float, x: Float, y: Float) = floatArrayOf(x0, y0, x, y, x, y)

private val outlines: Map<BottleStyle, Outline> = mapOf(
    BottleStyle.SOJU to Outline(.11f, 0f, .14f, 0f, .15f, .02f, .15f, .05f, *line(.15f, .05f, .15f, .52f), .15f, .67f, .06f, .68f, .055f, .82f, *line(.055f, .82f, .055f, 1f)),
    BottleStyle.BEER to Outline(.13f, 0f, .16f, 0f, .17f, .02f, .17f, .05f, *line(.17f, .05f, .17f, .48f), .17f, .64f, .07f, .66f, .06f, .86f, *line(.06f, .86f, .06f, .95f), *line(.074f, .95f, .074f, 1f)),
    BottleStyle.WINE to Outline(.13f, 0f, .145f, 0f, .15f, .01f, .15f, .04f, *line(.15f, .04f, .15f, .60f), .15f, .72f, .048f, .69f, .046f, .80f, *line(.046f, .80f, .046f, .96f), *line(.056f, .96f, .056f, 1f)),
    BottleStyle.CHAMPAGNE to Outline(.16f, 0f, .185f, 0f, .19f, .02f, .19f, .05f, *line(.19f, .05f, .19f, .32f), .19f, .60f, .06f, .60f, .052f, .86f, *line(.052f, .86f, .052f, .95f), *line(.066f, .95f, .066f, 1f)),
    BottleStyle.MAKGEOLLI to Outline(.17f, 0f, .20f, 0f, .20f, .03f, .19f, .07f, .18f, .12f, .20f, .13f, .20f, .18f, *line(.20f, .18f, .20f, .50f), .20f, .70f, .085f, .73f, .08f, .86f, *line(.08f, .86f, .08f, 1f)),
    BottleStyle.WHISKY to Outline(.22f, 0f, .24f, 0f, .25f, .01f, .25f, .04f, *line(.25f, .04f, .25f, .60f), .25f, .70f, .075f, .66f, .07f, .78f, *line(.07f, .78f, .07f, .91f), *line(.095f, .91f, .095f, 1f)),
    BottleStyle.GOURD to Outline(.13f, 0f, .32f, .02f, .34f, .36f, .17f, .46f, .11f, .50f, .13f, .53f, .155f, .58f, .20f, .71f, .06f, .74f, .05f, .84f, .05f, .92f, .08f, .95f, .095f, 1f),
    BottleStyle.CAN to Outline(.23f, 0f, .25f, .01f, .28f, .04f, .28f, .08f, *line(.28f, .08f, .28f, .90f), .28f, .95f, .25f, .97f, .24f, 1f),
)

private fun outlinePath(style: BottleStyle, cx: Float, bottom: Float, h: Float): Path {
    val o = outlines.getValue(style)
    val p = Path()
    fun x(v: Float) = cx + v * h
    fun l(v: Float) = cx - v * h
    fun y(v: Float) = bottom - v * h
    p.moveTo(x(o.x), y(o.y))
    val pts = mutableListOf(o.x to o.y)
    for (i in o.c.indices step 6) {
        p.cubicTo(x(o.c[i]), y(o.c[i + 1]), x(o.c[i + 2]), y(o.c[i + 3]), x(o.c[i + 4]), y(o.c[i + 5]))
        pts += o.c[i + 4] to o.c[i + 5]
    }
    p.lineTo(l(pts.last().first), y(pts.last().second))
    for (i in o.c.size - 6 downTo 0 step 6) {
        val end = pts[i / 6]
        p.cubicTo(l(o.c[i + 2]), y(o.c[i + 3]), l(o.c[i]), y(o.c[i + 1]), l(end.first), y(end.second))
    }
    p.close()
    return p
}

/**
 * 병 하나. [h]는 소주병 기준 높이이고 실제 키는 모양마다 다르다.
 * @param liquid 남은 술 0..1, @param soil 흙과 뿌리 0..1, @param body 유리의 진하기
 */
fun DrawScope.drawBottle(look: BottleLook, cx: Float, bottom: Float, h: Float, liquid: Float = 0f, soil: Float = 0f, shadow: Boolean = true, body: Float = .62f) {
    val tall = h * look.style.tall
    val glass = outlinePath(look.style, cx, bottom, tall)
    val b = glass.getBounds(); val w = b.width
    val color = look.glass.color
    val solid = opaque(look)
    val dark = lerp(color, Color(0xFF0B1A16), .55f)
    if (shadow) drawOval(Brush.radialGradient(listOf(Color.Black.copy(alpha = .38f), Color.Transparent), Offset(cx, bottom), w * .95f), Offset(cx - w * .95f, bottom - tall * .045f), Size(w * 1.9f, tall * .09f))
    drawPath(glass, Brush.horizontalGradient(0f to lerp(color, Color.White, .22f), .35f to color, 1f to lerp(color, dark, .55f), startX = b.left, endX = b.right), alpha = if (solid) 1f else body)
    clipPath(glass) {
        if (!solid) {
            if (liquid > .01f) {
                val top = bottom - tall * (.06f + .74f * liquid.coerceIn(0f, 1f))
                drawRect(Brush.verticalGradient(listOf(Color(0xFFF1FFF6), Color(0xFFCDEEDC)), top, bottom), Offset(b.left, top), Size(w, bottom - top), alpha = .58f)
                drawOval(Color.White, Offset(b.left, top - tall * .012f), Size(w, tall * .024f), alpha = .75f)
            }
            if (soil > .01f) {
                val top = bottom - tall * .22f * soil
                drawRect(Color(0xFF4A3426), Offset(b.left, top), Size(w, bottom - top), alpha = .92f)
                for (i in 0..6) drawCircle(Color(0xFF7A5A40), tall * .008f, Offset(b.left + w * (.12f + .13f * i), top + tall * (.03f + .03f * (i * 3 % 5)) * soil))
                for (i in -2..2) {
                    val root = Path().apply {
                        moveTo(cx, bottom - tall * .80f)
                        cubicTo(cx, bottom - tall * .55f, cx + i * w * .20f, bottom - tall * .50f, cx + i * w * .17f, bottom - tall * (.80f - .66f * soil))
                    }
                    drawPath(root, Color(0xFFE9DFC6), alpha = .62f * soil, style = Stroke(tall * .010f, cap = StrokeCap.Round))
                }
            }
        }
        label(look.style, cx, bottom, tall, b)
        // 왼쪽에서 드는 빛
        drawRoundRect(Color.White, Offset(b.left + w * .11f, bottom - tall * .60f), Size(w * .085f, tall * .50f), CornerRadius(w * .05f), alpha = if (solid) .35f else .42f)
        drawRect(Brush.horizontalGradient(listOf(Color.Transparent, Color.Black.copy(alpha = .20f)), cx, b.right), Offset(cx, b.top), Size(b.right - cx, b.height))
    }
    drawPath(glass, dark, alpha = .75f, style = Stroke((tall * .012f).coerceAtLeast(1f), join = StrokeJoin.Round))
}

private fun DrawScope.label(style: BottleStyle, cx: Float, bottom: Float, h: Float, b: Rect) {
    fun y(v: Float) = bottom - v * h
    val w = b.width
    val paper = Color(0xFFF7F2E2); val sun = Color(0xFFEBA43C); val ink = Color(0xFF1F3B33)
    fun band(top: Float, low: Float, color: Color) = drawRect(color, Offset(b.left, y(top)), Size(w, (top - low) * h))
    when (style) {
        BottleStyle.SOJU -> {
            band(.46f, .19f, paper); band(.21f, .19f, Color(0xFF1E8A5E))
            drawCircle(sun, h * .048f, Offset(cx, y(.35f)))
            drawArc(Color(0xFF1E8A5E), 180f, 180f, true, Offset(cx - h * .085f, y(.29f)), Size(h * .17f, h * .08f))
        }
        BottleStyle.BEER -> {
            drawOval(paper, Offset(cx - h * .14f, y(.46f)), Size(h * .28f, h * .32f)); drawOval(sun, Offset(cx - h * .118f, y(.44f)), Size(h * .236f, h * .28f), style = Stroke(h * .012f))
            // 보리 이삭
            drawLine(ink, Offset(cx, y(.19f)), Offset(cx, y(.40f)), h * .008f)
            for (i in 0..3) for (s in listOf(-1f, 1f)) rotate(s * 35f, Offset(cx, y(.26f + i * .035f))) { drawOval(sun, Offset(cx - h * .012f + s * h * .012f, y(.30f + i * .035f)), Size(h * .024f, h * .042f)) }
            band(.90f, .72f, sun)
        }
        BottleStyle.WINE -> {
            band(.50f, .20f, paper)
            for (r in 0..2) for (k in 0..(2 - r)) drawCircle(Color(0xFF7B2544), h * .018f, Offset(cx + (k - (2 - r) / 2f) * h * .036f, y(.42f - r * .031f)))
            drawLine(ink, Offset(cx - h * .07f, y(.28f)), Offset(cx + h * .07f, y(.28f)), h * .008f); drawLine(ink, Offset(cx - h * .045f, y(.25f)), Offset(cx + h * .045f, y(.25f)), h * .006f)
            band(1f, .80f, Color(0xFF7B2544))
        }
        BottleStyle.CHAMPAGNE -> {
            band(1f, .68f, Color(0xFFE2BC62)); band(.70f, .68f, Color(0xFFB98D33))
            val shield = Path().apply { moveTo(cx - h * .12f, y(.38f)); lineTo(cx + h * .12f, y(.38f)); lineTo(cx + h * .12f, y(.20f)); quadraticTo(cx, y(.08f), cx - h * .12f, y(.20f)); close() }
            drawPath(shield, paper); drawPath(shield, Color(0xFFD0A246), style = Stroke(h * .010f))
            for (i in 0..4) drawCircle(sun, h * (.008f + .004f * (i % 3)), Offset(cx + h * listOf(-.03f, .025f, -.005f, .04f, -.045f)[i], y(.20f + i * .032f)))
        }
        BottleStyle.MAKGEOLLI -> {
            band(.48f, .20f, Color(0xFF6FAE5C))
            drawArc(paper, 0f, 180f, true, Offset(cx - h * .095f, y(.405f)), Size(h * .19f, h * .20f)); drawOval(Color(0xFFFFFDF4), Offset(cx - h * .095f, y(.328f)), Size(h * .19f, h * .046f))
            band(1f, .90f, Color(0xFF6FAE5C))
        }
        BottleStyle.WHISKY -> {
            band(.46f, .16f, Color(0xFF1C1A18)); band(.435f, .425f, sun); band(.195f, .185f, sun)
            val d = Path().apply { moveTo(cx, y(.40f)); lineTo(cx + h * .05f, y(.31f)); lineTo(cx, y(.22f)); lineTo(cx - h * .05f, y(.31f)); close() }
            drawPath(d, sun)
            band(1f, .91f, Color(0xFF3A2A1E))
        }
        BottleStyle.GOURD -> {
            // 붓으로 그린 난초
            val c = Color(0xFF2F5C8F)
            for ((dx, top, bend) in listOf(Triple(-.10f, .36f, -.02f), Triple(.02f, .42f, .03f), Triple(.12f, .33f, .06f), Triple(-.03f, .28f, -.08f))) drawPath(Path().apply {
                moveTo(cx - h * .02f, y(.08f)); quadraticTo(cx + bend * h, y(.24f), cx + dx * h, y(top)); quadraticTo(cx + (bend + .02f) * h, y(.22f), cx + h * .005f, y(.08f)); close()
            }, c)
            for (k in 0..4) drawCircle(Color(0xFFD9534A), h * .011f, Offset(cx + h * (.045f + .016f * kotlin.math.cos(k * 1.257f)), y(.31f + .016f * kotlin.math.sin(k * 1.257f))))
            band(.545f, .50f, Color(0xFFC94B3C))
        }
        BottleStyle.CAN -> {
            drawRect(Brush.verticalGradient(listOf(Color.White.copy(alpha = .5f), Color.Transparent), y(1f), y(.86f)), Offset(b.left, y(1f)), Size(w, h * .14f))
            drawCircle(paper, h * .19f, Offset(cx, y(.50f))); drawCircle(sun, h * .10f, Offset(cx, y(.54f)))
            drawPath(Path().apply {
                moveTo(b.left, y(.44f)); cubicTo(cx - w * .2f, y(.54f), cx, y(.34f), b.right, y(.46f)); lineTo(b.right, y(.24f)); cubicTo(cx, y(.12f), cx - w * .2f, y(.32f), b.left, y(.22f)); close()
            }, Color.White, alpha = .88f)
        }
    }
}

@Composable
fun BottlePicture(look: BottleLook, modifier: Modifier) = Canvas(modifier) {
    // 가장 큰 병도 넘치지 않게 맞춘다.
    drawBottle(look, size.width / 2, size.height * .97f, size.height * .80f, shadow = false, body = .92f)
}
