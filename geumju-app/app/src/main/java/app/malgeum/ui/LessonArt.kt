package app.malgeum.ui

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.*
import app.malgeum.core.Lesson
import kotlin.math.*

/** 공부마다 정해진 색 */
val Lesson.color: Color
    get() = when (this) {
        Lesson.BRAIN -> Color(0xFFE8879C); Lesson.FACE -> Color(0xFFE9785C); Lesson.THROAT -> Color(0xFFCF5A56); Lesson.HEART -> Color(0xFFD9404F)
        Lesson.LIVER -> Color(0xFFA84B3C); Lesson.STOMACH -> Color(0xFFE59A4C); Lesson.GUT -> Color(0xFFD98679); Lesson.SLEEP -> Color(0xFF4A5CA8)
        Lesson.MIND -> Color(0xFF6C6FB8); Lesson.MUSCLE -> Color(0xFFC25B43); Lesson.CLOCK -> Color(0xFF2E8C86); Lesson.HABIT -> Color(0xFF7B5AA6); Lesson.BABY -> Color(0xFFD9779B)
    }

@Composable
fun LessonPicture(lesson: Lesson, modifier: Modifier) = Canvas(modifier) {
    val s = min(size.width, size.height)
    lessonArt(lesson, Offset(size.width / 2, size.height / 2), s)
}

/** 가운데 [c], 한 변 [s]인 네모 안에 그린다. */
fun DrawScope.lessonArt(lesson: Lesson, c: Offset, s: Float, color: Color = lesson.color) {
    val dark = lerp(color, Color(0xFF1A1420), .35f); val light = lerp(color, Color.White, .38f)
    val u = s / 100f
    fun p(x: Float, y: Float) = Offset(c.x + (x - 50) * u, c.y + (y - 50) * u)
    fun path(build: Path.((Float, Float) -> Offset) -> Unit) = Path().apply { build(::p) }
    fun Path.m(x: Float, y: Float) = p(x, y).let { moveTo(it.x, it.y) }
    fun Path.l(x: Float, y: Float) = p(x, y).let { lineTo(it.x, it.y) }
    fun Path.b(a: Float, b: Float, d: Float, e: Float, x: Float, y: Float) { val q = p(a, b); val r = p(d, e); val t = p(x, y); cubicTo(q.x, q.y, r.x, r.y, t.x, t.y) }
    fun stroke(w: Float) = Stroke(w * u, cap = StrokeCap.Round, join = StrokeJoin.Round)
    fun oval(col: Color, x: Float, y: Float, w: Float, h: Float) = drawOval(col, p(x, y), Size(w * u, h * u))

    when (lesson) {
        Lesson.BRAIN -> {
            drawPath(path { m(52f, 74f); b(56f, 82f, 64f, 86f, 62f, 94f); l(72f, 92f); b(72f, 82f, 70f, 76f, 68f, 70f); close() }, dark)
            drawPath(path { m(16f, 58f); b(6f, 44f, 14f, 26f, 30f, 24f); b(38f, 8f, 62f, 8f, 70f, 20f); b(88f, 22f, 96f, 42f, 88f, 56f); b(86f, 72f, 66f, 78f, 54f, 72f); b(42f, 80f, 20f, 74f, 16f, 58f); close() }, color)
            for (f in listOf(floatArrayOf(30f, 24f, 30f, 36f, 42f, 34f, 44f, 42f), floatArrayOf(52f, 14f, 48f, 26f, 60f, 30f, 56f, 42f), floatArrayOf(70f, 20f, 66f, 32f, 78f, 34f, 74f, 46f), floatArrayOf(16f, 50f, 28f, 44f, 34f, 56f, 46f, 52f), floatArrayOf(54f, 72f, 50f, 60f, 64f, 58f, 66f, 48f)))
                drawPath(path { m(f[0], f[1]); b(f[2], f[3], f[4], f[5], f[6], f[7]) }, dark, style = stroke(3.2f))
            drawPath(path { m(22f, 40f); b(24f, 34f, 28f, 31f, 32f, 30f) }, light, style = stroke(3.4f))
        }
        Lesson.FACE -> {
            oval(Color(0xFFF3C9A5), 18f, 12f, 64f, 76f)
            drawPath(path { m(16f, 42f); b(12f, 10f, 40f, 2f, 54f, 8f); b(82f, 6f, 90f, 28f, 84f, 44f); b(78f, 28f, 62f, 28f, 50f, 24f); b(36f, 28f, 22f, 28f, 16f, 42f); close() }, Color(0xFF3B2A28))
            for (x in listOf(24f, 60f)) oval(color.copy(alpha = .75f), x, 52f, 17f, 13f)
            for (x in listOf(33f, 60f)) drawPath(path { m(x, 47f); b(x + 2, 43f, x + 6, 43f, x + 8, 47f) }, Color(0xFF3B2A28), style = stroke(2.6f))
            drawPath(path { m(42f, 70f); b(46f, 74f, 54f, 74f, 58f, 70f) }, dark, style = stroke(2.8f))
        }
        Lesson.THROAT -> {
            drawPath(path { m(18f, 32f); b(30f, 14f, 42f, 22f, 50f, 24f); b(58f, 22f, 70f, 14f, 82f, 32f); b(72f, 54f, 28f, 54f, 18f, 32f); close() }, color)
            drawPath(path { m(26f, 33f); b(40f, 28f, 60f, 28f, 74f, 33f); b(64f, 45f, 36f, 45f, 26f, 33f); close() }, Color(0xFF4A1820))
            drawPath(path { m(32f, 32f); b(44f, 29f, 56f, 29f, 68f, 32f); l(66f, 35f); b(56f, 33f, 44f, 33f, 34f, 35f); close() }, Color.White)
            drawPath(path { m(43f, 52f); b(46f, 64f, 40f, 78f, 46f, 94f); l(58f, 94f); b(54f, 78f, 60f, 64f, 57f, 52f); close() }, light)
            for (y in listOf(60f, 69f, 78f, 87f)) drawLine(dark, p(47f, y), p(54f, y), 2.4f * u, StrokeCap.Round)
        }
        Lesson.HEART -> {
            drawPath(path { m(42f, 30f); b(40f, 16f, 44f, 8f, 52f, 6f); l(60f, 10f); b(54f, 16f, 54f, 24f, 56f, 30f); close() }, Color(0xFF4F78B8))
            drawPath(path { m(56f, 28f); b(58f, 14f, 72f, 12f, 76f, 22f); l(68f, 26f); b(66f, 22f, 64f, 26f, 64f, 32f); close() }, dark)
            drawPath(path { m(50f, 34f); b(40f, 20f, 14f, 24f, 16f, 48f); b(18f, 72f, 42f, 82f, 58f, 94f); b(72f, 82f, 90f, 62f, 82f, 40f); b(76f, 24f, 56f, 24f, 50f, 34f); close() }, color)
            drawPath(path { m(26f, 46f); b(27f, 38f, 32f, 34f, 38f, 34f) }, light, style = stroke(5f))
            drawPath(path { m(20f, 60f); l(36f, 60f); l(42f, 46f); l(52f, 74f); l(59f, 56f); l(63f, 60f); l(80f, 60f) }, Color.White, style = stroke(3.4f))
        }
        Lesson.LIVER -> {
            drawPath(path { m(8f, 44f); b(12f, 22f, 40f, 20f, 58f, 24f); b(76f, 26f, 90f, 24f, 94f, 34f); b(92f, 48f, 74f, 52f, 62f, 58f); b(50f, 68f, 38f, 82f, 22f, 78f); b(8f, 72f, 4f, 56f, 8f, 44f); close() }, color)
            drawPath(path { m(58f, 25f); b(56f, 38f, 58f, 48f, 60f, 58f) }, dark, style = stroke(3f))
            drawPath(path { m(44f, 70f); b(42f, 78f, 46f, 88f, 52f, 84f); b(56f, 80f, 54f, 70f, 52f, 65f); close() }, Color(0xFF6F9A4A))
            drawPath(path { m(17f, 44f); b(20f, 34f, 30f, 31f, 40f, 31f) }, light, style = stroke(5f))
        }
        Lesson.STOMACH -> {
            drawPath(path { m(30f, 76f); b(46f, 90f, 74f, 88f, 92f, 70f); b(94f, 78f, 84f, 94f, 62f, 96f); b(46f, 98f, 32f, 90f, 30f, 76f); close() }, Color(0xFFEBC767))
            drawPath(path { m(48f, 6f); l(60f, 6f); b(58f, 18f, 62f, 22f, 72f, 24f); b(92f, 30f, 88f, 62f, 68f, 72f); b(48f, 82f, 32f, 74f, 22f, 80f); l(16f, 68f); b(28f, 58f, 44f, 62f, 48f, 48f); b(52f, 32f, 48f, 18f, 48f, 6f); close() }, color)
            drawPath(path { m(66f, 34f); b(76f, 40f, 74f, 54f, 62f, 60f) }, light, style = stroke(5f))
        }
        Lesson.GUT -> {
            drawPath(path { m(20f, 84f); l(20f, 34f); b(18f, 16f, 34f, 20f, 50f, 22f); b(66f, 24f, 82f, 14f, 81f, 34f); l(80f, 68f); b(80f, 82f, 66f, 78f, 60f, 84f); l(56f, 94f) }, color, style = stroke(14f))
            for (y in listOf(36f, 48f, 60f, 72f)) { drawLine(dark, p(15f, y), p(25f, y), 2f * u, StrokeCap.Round); if (y < 70f) drawLine(dark, p(76f, y), p(86f, y), 2f * u, StrokeCap.Round) }
            drawPath(path { m(38f, 40f); b(72f, 34f, 70f, 50f, 48f, 49f); b(28f, 50f, 34f, 62f, 54f, 59f); b(70f, 58f, 66f, 72f, 40f, 69f) }, light, style = stroke(8f))
        }
        Lesson.SLEEP -> {
            drawCircle(color, 42f * u, c)
            drawPath(path { m(58f, 18f); b(24f, 22f, 24f, 74f, 60f, 78f); b(30f, 90f, 10f, 66f, 18f, 42f); b(24f, 22f, 44f, 14f, 58f, 18f); close() }, Color(0xFFFFE6A0))
            for ((x, y, r) in listOf(Triple(66f, 34f, 2.6f), Triple(76f, 54f, 1.8f), Triple(60f, 56f, 1.6f), Triple(72f, 68f, 2.2f))) drawCircle(Color.White, r * u, p(x, y))
        }
        Lesson.MIND -> {
            drawPath(path { m(20f, 60f); b(4f, 58f, 8f, 36f, 24f, 38f); b(26f, 16f, 60f, 14f, 66f, 32f); b(84f, 24f, 98f, 48f, 82f, 60f); close() }, color)
            drawPath(path { m(26f, 44f); b(28f, 32f, 36f, 26f, 46f, 26f) }, light, style = stroke(5f))
            for ((x, y) in listOf(28f to 70f, 42f to 78f, 56f to 70f, 70f to 78f)) drawPath(path { m(x, y); b(x - 6, y + 9, x + 6, y + 9, x, y); close() }, Color(0xFF6DB6E3), style = stroke(3.2f))
        }
        Lesson.MUSCLE -> {
            drawPath(path { m(20f, 88f); b(14f, 66f, 20f, 40f, 34f, 22f); l(34f, 12f); b(44f, 6f, 58f, 10f, 56f, 24f); l(46f, 30f); b(40f, 42f, 40f, 50f, 42f, 54f); b(54f, 42f, 82f, 42f, 90f, 62f); b(94f, 80f, 78f, 92f, 56f, 90f); close() }, Color(0xFFF0B892))
            drawPath(path { m(44f, 58f); b(54f, 48f, 74f, 48f, 80f, 60f); b(74f, 72f, 54f, 74f, 44f, 58f); close() }, color)
            for (k in 0..2) drawPath(path { m(51f + k * 7, 56f); b(54f + k * 7, 60f, 54f + k * 7, 63f, 52f + k * 7, 67f) }, dark, style = stroke(1.8f))
        }
        Lesson.CLOCK -> {
            drawCircle(color, 42f * u, c); drawCircle(Color(0xFFFBF7EA), 34f * u, c)
            for (k in 0 until 12) rotate(k * 30f, c) { drawLine(dark, p(50f, 20f), p(50f, if (k % 3 == 0) 27f else 23.5f), 2.4f * u, StrokeCap.Round) }
            drawLine(dark, c, p(50f, 32f), 4.4f * u, StrokeCap.Round); drawLine(Color(0xFFE59A4C), c, p(66f, 59f), 4.4f * u, StrokeCap.Round); drawCircle(dark, 4f * u, c)
        }
        Lesson.HABIT -> {
            // 돌고 도는 고리와 빠져나가는 새싹
            drawArc(color, -50f, 290f, false, p(18f, 20f), Size(62f * u, 62f * u), style = stroke(9f))
            drawPath(path { m(60f, 10f); l(80f, 24f); l(60f, 38f); close() }, color)
            drawLine(Color(0xFF3F8F4E), p(49f, 66f), p(49f, 46f), 4f * u, StrokeCap.Round)
            drawPath(path { m(49f, 52f); b(36f, 54f, 32f, 44f, 34f, 38f); b(44f, 38f, 50f, 44f, 49f, 52f); close() }, Color(0xFF5CC56F))
            drawPath(path { m(49f, 48f); b(62f, 50f, 66f, 40f, 64f, 34f); b(54f, 34f, 48f, 40f, 49f, 48f); close() }, Color(0xFF3FAE5A))
        }
        Lesson.BABY -> {
            drawPath(path { m(50f, 90f); b(4f, 62f, 10f, 16f, 38f, 18f); b(46f, 18f, 50f, 26f, 50f, 28f); b(50f, 26f, 54f, 18f, 62f, 18f); b(90f, 16f, 96f, 62f, 50f, 90f); close() }, lerp(color, Color.White, .25f))
            drawCircle(Color(0xFFF7D3B5), 13f * u, p(44f, 42f))
            drawPath(path { m(52f, 48f); b(68f, 50f, 70f, 72f, 52f, 74f); b(40f, 74f, 36f, 66f, 44f, 62f); b(38f, 58f, 42f, 50f, 52f, 48f); close() }, Color(0xFFF7D3B5))
            drawPath(path { m(38f, 43f); b(39f, 45f, 42f, 45f, 43f, 43f) }, dark, style = stroke(1.8f))
        }
    }
}
