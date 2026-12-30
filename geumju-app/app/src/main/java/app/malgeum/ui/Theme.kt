package app.malgeum.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.*
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.unit.sp
import app.malgeum.R
import app.malgeum.core.DrinkType

/** 간판 글씨체는 숫자와 제목에만, 본문은 프리텐다드 */
val Sign = FontFamily(Font(R.font.dohyeon))
val Body = FontFamily(Font(R.font.pretendard_regular, FontWeight.Normal), Font(R.font.pretendard_semibold, FontWeight.SemiBold))

private val light = lightColorScheme(
    primary = Color(0xFF0E6B4C), onPrimary = Color.White,
    background = Color(0xFFEAF1EE), onBackground = Color(0xFF10241F),
    surface = Color.White, onSurface = Color(0xFF10241F),
    surfaceVariant = Color(0xFFD9E5E0), onSurfaceVariant = Color(0xFF4A5F58),
    secondaryContainer = Color(0xFFD9E5E0), outline = Color(0xFFB4C5BE), tertiary = Color(0xFFB26A00), error = Color(0xFFB3361E),
)
private val dark = darkColorScheme(
    primary = Color(0xFF63CFA0), onPrimary = Color(0xFF00291A),
    background = Color(0xFF0E1A1C), onBackground = Color(0xFFE3ECE8),
    surface = Color(0xFF18272A), onSurface = Color(0xFFE3ECE8),
    surfaceVariant = Color(0xFF263A3D), onSurfaceVariant = Color(0xFFA3B8B2),
    secondaryContainer = Color(0xFF263A3D), outline = Color(0xFF45595B), tertiary = Color(0xFFF2B04E), error = Color(0xFFFF9B85),
)

val DrinkType.color: Color
    get() = when (this) {
        DrinkType.SOJU -> Color(0xFF16915F)
        DrinkType.BEER -> Color(0xFFD98A12)
        DrinkType.WINE -> Color(0xFF9C2F4F)
        DrinkType.MAKGEOLLI -> Color(0xFF8C8A6E)
        DrinkType.SPIRIT -> Color(0xFF8A4B22)
    }

@Composable
fun MalgeumTheme(dark: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    // 한글이 단어 중간에서 끊기지 않게 한다(안드로이드 13부터 적용).
    val b = TextStyle(fontFamily = Body, lineBreak = LineBreak.Paragraph.copy(wordBreak = LineBreak.WordBreak.Phrase))
    MaterialTheme(
        colorScheme = if (dark) app.malgeum.ui.dark else light,
        typography = Typography(
            headlineMedium = TextStyle(fontFamily = Sign, fontSize = 28.sp, lineHeight = 36.sp),
            titleLarge = TextStyle(fontFamily = Sign, fontSize = 21.sp, lineHeight = 28.sp),
            titleMedium = b.copy(fontWeight = FontWeight.SemiBold, fontSize = 16.sp, lineHeight = 23.sp),
            bodyLarge = b.copy(fontSize = 16.sp, lineHeight = 25.sp),
            bodyMedium = b.copy(fontSize = 14.sp, lineHeight = 21.sp),
            labelLarge = b.copy(fontWeight = FontWeight.SemiBold, fontSize = 15.sp, lineHeight = 20.sp),
            labelMedium = b.copy(fontSize = 12.sp, lineHeight = 16.sp),
        ),
    ) { CompositionLocalProvider(LocalContentColor provides MaterialTheme.colorScheme.onBackground, content = content) }
}
