package com.mikeweather.app

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.RowScope
import androidx.compose.material3.LocalContentColor
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.SolidColor

data class AndroidThemeOption(
    val id: String,
    val name: String,
    val subtitle: String
)

data class AndroidAccentPalette(
    val id: String,
    val name: String,
    val primary: Color,
    val secondary: Color,
    val tertiary: Color,
    val temp: Color,
    val humidity: Color,
    val pressure: Color
)

data class WeatherThemeTokens(
    val styleId: String,
    val palette: AndroidAccentPalette,
    val isDark: Boolean,
    val pageBackground: Brush,
    val cardColor: Color,
    val cardBorderColor: Color,
    val cardBorderWidth: Dp,
    val cardCornerRadius: Dp,
    val cardElevation: Dp,
    val buttonCornerRadius: Dp,
    val inkColor: Color,
    val mutedColor: Color,
    val useMonospaceHeaders: Boolean
)

val ANDROID_THEME_OPTIONS = listOf(
    AndroidThemeOption("google-2026", "Gradient", "Soft light-to-palette gradient & airy glass"),
    AndroidThemeOption("material-you", "Material You", "Tonal adaptive surfaces & rounded geometry"),
    AndroidThemeOption("minimal-outline", "Minimalist Outline", "Crisp hairline borders, zero fill clutter"),
    AndroidThemeOption("flat-crisp", "Flat Crisp", "Borealis & CandyCons vivid flat contrast"),
    AndroidThemeOption("textile-3d", "3D Textile & Plush", "Soft pillowy elevation & warm tactile depth"),
    AndroidThemeOption("retro-vintage", "Retro & Vintage", "Warm paper stock, crisp ink & analog meter feel")
)

val ANDROID_ACCENT_PALETTES = listOf(
    AndroidAccentPalette(
        id = "sky-cobalt",
        name = "Sky Cobalt",
        primary = Color(0xFF0284C7),
        secondary = Color(0xFF0EA5E9),
        tertiary = Color(0xFF6366F1),
        temp = Color(0xFFE8590C),
        humidity = Color(0xFF1C7ED6),
        pressure = Color(0xFF7048E8)
    ),
    AndroidAccentPalette(
        id = "aurora-iris",
        name = "Aurora Iris",
        primary = Color(0xFF6366F1),
        secondary = Color(0xFF9333EA),
        tertiary = Color(0xFFEC4899),
        temp = Color(0xFFF97316),
        humidity = Color(0xFF0284C7),
        pressure = Color(0xFF7C3AED)
    ),
    AndroidAccentPalette(
        id = "emerald-mint",
        name = "Emerald Mint",
        primary = Color(0xFF059669),
        secondary = Color(0xFF0D9488),
        tertiary = Color(0xFF16A34A),
        temp = Color(0xFFEA580C),
        humidity = Color(0xFF0D9488),
        pressure = Color(0xFF4F46E5)
    ),
    AndroidAccentPalette(
        id = "coral-sunset",
        name = "Coral Sunset",
        primary = Color(0xFFE11D48),
        secondary = Color(0xFFF97316),
        tertiary = Color(0xFFA855F7),
        temp = Color(0xFFDC2626),
        humidity = Color(0xFF0284C7),
        pressure = Color(0xFF9333EA)
    ),
    AndroidAccentPalette(
        id = "candy-berry",
        name = "Candy Berry",
        primary = Color(0xFF4285F4),
        secondary = Color(0xFF8B5CF6),
        tertiary = Color(0xFFEA4335),
        temp = Color(0xFFEA580C),
        humidity = Color(0xFF2563EB),
        pressure = Color(0xFF9333EA)
    ),
    AndroidAccentPalette(
        id = "amber-ochre",
        name = "Amber Ochre",
        primary = Color(0xFFD97706),
        secondary = Color(0xFFEA580C),
        tertiary = Color(0xFF0F766E),
        temp = Color(0xFFC2410C),
        humidity = Color(0xFF0F766E),
        pressure = Color(0xFF6D28D9)
    ),
    AndroidAccentPalette(
        id = "slate-mono",
        name = "Slate Mono",
        primary = Color(0xFF18181B),
        secondary = Color(0xFF3F3F46),
        tertiary = Color(0xFF52525B),
        temp = Color(0xFFD9480F),
        humidity = Color(0xFF1971C2),
        pressure = Color(0xFF5F3DC4)
    )
)

fun findAccentPalette(id: String): AndroidAccentPalette =
    ANDROID_ACCENT_PALETTES.firstOrNull { it.id == id } ?: ANDROID_ACCENT_PALETTES.first()

val LocalWeatherThemeTokens = staticCompositionLocalOf {
    buildThemeTokens("google-2026", ANDROID_ACCENT_PALETTES.first(), isDark = false)
}

fun buildThemeTokens(
    styleId: String,
    palette: AndroidAccentPalette,
    isDark: Boolean
): WeatherThemeTokens {
    return when (styleId) {
        "material-you" -> WeatherThemeTokens(
            styleId = styleId,
            palette = palette,
            isDark = isDark,
            pageBackground = Brush.verticalGradient(
                if (isDark) listOf(Color(0xFF101520), Color(0xFF131926))
                else listOf(palette.primary.tintOverWhite(0.05f), palette.primary.tintOverWhite(0.09f))
            ),
            cardColor = if (isDark) Color(0xFF1B2333) else palette.primary.tintOverWhite(0.11f),
            cardBorderColor = if (isDark) palette.primary.copy(alpha = 0.25f) else palette.primary.copy(alpha = 0.20f),
            cardBorderWidth = 1.dp,
            cardCornerRadius = 26.dp,
            cardElevation = 0.dp,
            buttonCornerRadius = 999.dp,
            inkColor = if (isDark) Color(0xFFEDF1F7) else Color(0xFF171C22),
            mutedColor = if (isDark) Color(0xFFA6B2C2) else Color(0xFF46505C),
            useMonospaceHeaders = false
        )

        "minimal-outline" -> WeatherThemeTokens(
            styleId = styleId,
            palette = palette,
            isDark = isDark,
            pageBackground = Brush.verticalGradient(
                if (isDark) listOf(Color(0xFF09090B), Color(0xFF09090B))
                else listOf(Color(0xFFFFFFFF), Color(0xFFFFFFFF))
            ),
            cardColor = if (isDark) Color(0xFF09090B) else Color(0xFFFFFFFF),
            cardBorderColor = if (isDark) Color(0xFFE4E4E7) else Color(0xFF18181B),
            cardBorderWidth = 1.5.dp,
            cardCornerRadius = 4.dp,
            cardElevation = 0.dp,
            buttonCornerRadius = 4.dp,
            inkColor = if (isDark) Color(0xFFFAFAFA) else Color(0xFF09090B),
            mutedColor = if (isDark) Color(0xFFA1A1AA) else Color(0xFF52525B),
            useMonospaceHeaders = false
        )

        "flat-crisp" -> WeatherThemeTokens(
            styleId = styleId,
            palette = palette,
            isDark = isDark,
            pageBackground = Brush.verticalGradient(
                if (isDark) listOf(Color(0xFF111827), Color(0xFF111827))
                else listOf(Color(0xFFEEF2F7), Color(0xFFEEF2F7))
            ),
            cardColor = if (isDark) Color(0xFF1E293B) else Color(0xFFFFFFFF),
            cardBorderColor = if (isDark) Color(0xFF334155) else Color(0xFFCBD5E1),
            cardBorderWidth = 2.dp,
            cardCornerRadius = 12.dp,
            cardElevation = 0.dp,
            buttonCornerRadius = 8.dp,
            inkColor = if (isDark) Color(0xFFF8FAFC) else Color(0xFF0F172A),
            mutedColor = if (isDark) Color(0xFF94A3B8) else Color(0xFF475569),
            useMonospaceHeaders = false
        )

        "textile-3d" -> WeatherThemeTokens(
            styleId = styleId,
            palette = palette,
            isDark = isDark,
            pageBackground = Brush.verticalGradient(
                if (isDark) listOf(Color(0xFF171C26), Color(0xFF1A202C))
                else listOf(Color(0xFFE7EBF2), Color(0xFFE3E8F0))
            ),
            cardColor = if (isDark) Color(0xFF212836) else Color(0xFFF0F4FA),
            cardBorderColor = if (isDark) Color(0x18FFFFFF) else Color(0xD9FFFFFF),
            cardBorderWidth = 1.dp,
            cardCornerRadius = 24.dp,
            cardElevation = if (isDark) 6.dp else 9.dp,
            buttonCornerRadius = 16.dp,
            inkColor = if (isDark) Color(0xFFF1F5F9) else Color(0xFF1E293B),
            mutedColor = if (isDark) Color(0xFF9FB0C8) else Color(0xFF475569),
            useMonospaceHeaders = false
        )

        "retro-vintage" -> WeatherThemeTokens(
            styleId = styleId,
            palette = palette,
            isDark = isDark,
            pageBackground = Brush.verticalGradient(
                if (isDark) listOf(Color(0xFF18140F), Color(0xFF14110C))
                else listOf(Color(0xFFF3EAD3), Color(0xFFECE0C4))
            ),
            cardColor = if (isDark) Color(0xFF231E16) else Color(0xFFFBF6E8),
            cardBorderColor = if (isDark) Color(0xFF8D7652) else Color(0xFF3B2F23),
            cardBorderWidth = 2.dp,
            cardCornerRadius = 6.dp,
            cardElevation = 0.dp,
            buttonCornerRadius = 4.dp,
            inkColor = if (isDark) Color(0xFFF2E5C9) else Color(0xFF2A2118),
            mutedColor = if (isDark) Color(0xFFB8A586) else Color(0xFF665543),
            useMonospaceHeaders = true
        )

        else -> WeatherThemeTokens( // google-2026 ("Gradient")
            styleId = "google-2026",
            palette = palette,
            isDark = isDark,
            pageBackground = Brush.linearGradient(
                if (isDark) listOf(Color(0xFF0C1222), Color(0xFF111A30), Color(0xFF141328))
                else listOf(
                    Color(0xFFFFFFFF),
                    palette.primary.tintOverWhite(0.08f),
                    palette.secondary.tintOverWhite(0.15f)
                )
            ),
            cardColor = if (isDark) Color(0xFF161F33) else Color(0xFFFFFFFF),
            cardBorderColor = if (isDark) palette.primary.copy(alpha = 0.28f) else palette.primary.copy(alpha = 0.18f),
            cardBorderWidth = 1.dp,
            cardCornerRadius = 20.dp,
            cardElevation = if (isDark) 0.dp else 3.dp,
            buttonCornerRadius = 999.dp,
            inkColor = if (isDark) Color(0xFFF1F5F9) else Color(0xFF101828),
            mutedColor = if (isDark) Color(0xFF94A3B8) else Color(0xFF526074),
            useMonospaceHeaders = false
        )
    }
}

private fun Color.tintOverWhite(fraction: Float): Color {
    val f = fraction.coerceIn(0f, 1f)
    return Color(
        red = 1f - (1f - red) * f,
        green = 1f - (1f - green) * f,
        blue = 1f - (1f - blue) * f,
        alpha = 1f
    )
}

@Composable
fun MikeWeatherTheme(
    styleId: String,
    accentId: String,
    colorModeId: String,
    content: @Composable () -> Unit
) {
    val systemDark = isSystemInDarkTheme()
    val isDark = when (colorModeId) {
        "dark" -> true
        "light" -> false
        else -> systemDark
    }
    val palette = findAccentPalette(accentId)
    val tokens = buildThemeTokens(styleId, palette, isDark)

    val colorScheme = if (isDark) {
        darkColorScheme(
            primary = palette.primary,
            onPrimary = Color.White,
            secondary = palette.secondary,
            background = Color(0xFF0E1420),
            surface = tokens.cardColor,
            surfaceVariant = tokens.cardColor,
            onBackground = tokens.inkColor,
            onSurface = tokens.inkColor,
            onSurfaceVariant = tokens.mutedColor,
            outline = tokens.cardBorderColor,
            outlineVariant = tokens.cardBorderColor
        )
    } else {
        lightColorScheme(
            primary = palette.primary,
            onPrimary = Color.White,
            secondary = palette.secondary,
            background = Color(0xFFF4F7FB),
            surface = tokens.cardColor,
            surfaceVariant = tokens.cardColor,
            onBackground = tokens.inkColor,
            onSurface = tokens.inkColor,
            onSurfaceVariant = tokens.mutedColor,
            outline = tokens.cardBorderColor,
            outlineVariant = tokens.cardBorderColor
        )
    }

    CompositionLocalProvider(LocalWeatherThemeTokens provides tokens) {
        MaterialTheme(colorScheme = colorScheme) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(tokens.pageBackground)
            ) {
                if (tokens.styleId == "textile-3d") {
                    Canvas(modifier = Modifier.fillMaxSize()) {
                        val step = 12.dp.toPx()
                        val lightLine = if (tokens.isDark) Color.White.copy(alpha = 0.035f) else Color.White.copy(alpha = 0.40f)
                        val darkLine = if (tokens.isDark) Color.Black.copy(alpha = 0.20f) else Color(0xFF94A3B8).copy(alpha = 0.14f)
                        val span = size.width + size.height
                        var d = -size.height
                        while (d < span) {
                            drawLine(lightLine, Offset(d, 0f), Offset(d + size.height, size.height), strokeWidth = 2f)
                            drawLine(darkLine, Offset(d + size.height, 0f), Offset(d, size.height), strokeWidth = 2f)
                            d += step
                        }
                    }
                }
                content()
            }
        }
    }
}

@Composable
fun ThemedButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    contentPadding: PaddingValues = PaddingValues(horizontal = 18.dp, vertical = 10.dp),
    content: @Composable RowScope.() -> Unit
) {
    val tokens = LocalWeatherThemeTokens.current
    val shape = RoundedCornerShape(tokens.buttonCornerRadius)
    val alpha = if (enabled) 1f else 0.5f

    val bgBrush: Brush = when (tokens.styleId) {
        "google-2026" -> Brush.linearGradient(
            listOf(
                tokens.palette.primary.copy(alpha = alpha),
                tokens.palette.secondary.copy(alpha = alpha),
                tokens.palette.tertiary.copy(alpha = alpha)
            )
        )
        "minimal-outline" -> SolidColor(Color.Transparent)
        "textile-3d" -> Brush.verticalGradient(
            listOf(
                tokens.palette.primary.tintOverWhite(0.18f).copy(alpha = alpha),
                tokens.palette.primary.copy(alpha = alpha),
                tokens.palette.primary.copy(
                    red = (tokens.palette.primary.red * 0.82f),
                    green = (tokens.palette.primary.green * 0.82f),
                    blue = (tokens.palette.primary.blue * 0.82f),
                    alpha = alpha
                )
            )
        )
        else -> SolidColor(tokens.palette.primary.copy(alpha = alpha))
    }

    val borderStroke: BorderStroke? = when (tokens.styleId) {
        "minimal-outline" -> BorderStroke(1.5.dp, tokens.palette.primary.copy(alpha = alpha))
        "retro-vintage" -> BorderStroke(2.dp, if (tokens.isDark) Color(0xFFF2E5C9) else Color(0xFF2A2118))
        "textile-3d" -> BorderStroke(1.dp, Color.White.copy(alpha = if (tokens.isDark) 0.22f else 0.45f))
        else -> null
    }

    val contentColor = when (tokens.styleId) {
        "minimal-outline" -> tokens.palette.primary.copy(alpha = alpha)
        else -> Color.White.copy(alpha = alpha)
    }

    val shadowDp = when (tokens.styleId) {
        "google-2026" -> 6.dp
        "textile-3d" -> 6.dp
        "flat-crisp", "retro-vintage" -> 3.dp
        else -> 0.dp
    }

    val buttonMod = modifier
        .then(if (shadowDp > 0.dp && enabled) Modifier.shadow(shadowDp, shape) else Modifier)
        .clip(shape)
        .background(bgBrush, shape)
        .then(if (borderStroke != null) Modifier.border(borderStroke, shape) else Modifier)
        .clickable(enabled = enabled, onClick = onClick)
        .padding(contentPadding)

    CompositionLocalProvider(LocalContentColor provides contentColor) {
        Row(
            modifier = buttonMod,
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically,
            content = content
        )
    }
}

@Composable
fun ThemedOutlinedButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    contentPadding: PaddingValues = PaddingValues(horizontal = 16.dp, vertical = 10.dp),
    content: @Composable RowScope.() -> Unit
) {
    val tokens = LocalWeatherThemeTokens.current
    val shape = RoundedCornerShape(tokens.buttonCornerRadius)
    val alpha = if (enabled) 1f else 0.5f

    val bgBrush: Brush = when (tokens.styleId) {
        "minimal-outline" -> SolidColor(Color.Transparent)
        "textile-3d" -> Brush.verticalGradient(
            if (tokens.isDark) listOf(Color(0xFF2A3244), Color(0xFF1F2634))
            else listOf(Color(0xFFF7F9FC), Color(0xFFE5EBF3))
        )
        "material-you" -> SolidColor(
            if (tokens.isDark) Color(0xFF242F42) else tokens.palette.primary.tintOverWhite(0.14f)
        )
        else -> SolidColor(tokens.cardColor)
    }

    val borderStroke = BorderStroke(
        width = if (tokens.styleId == "flat-crisp" || tokens.styleId == "retro-vintage") 2.dp else tokens.cardBorderWidth,
        color = tokens.cardBorderColor.copy(alpha = alpha)
    )

    val shadowDp = when (tokens.styleId) {
        "textile-3d" -> 4.dp
        "flat-crisp", "retro-vintage" -> 2.dp
        else -> 0.dp
    }

    val buttonMod = modifier
        .then(if (shadowDp > 0.dp && enabled) Modifier.shadow(shadowDp, shape) else Modifier)
        .clip(shape)
        .background(bgBrush, shape)
        .border(borderStroke, shape)
        .clickable(enabled = enabled, onClick = onClick)
        .padding(contentPadding)

    CompositionLocalProvider(LocalContentColor provides tokens.inkColor.copy(alpha = alpha)) {
        Row(
            modifier = buttonMod,
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically,
            content = content
        )
    }
}

@Composable
fun ThemedCard(
    modifier: Modifier = Modifier,
    containerColor: Color? = null,
    content: @Composable ColumnScope.() -> Unit
) {
    val tokens = LocalWeatherThemeTokens.current
    Card(
        modifier = modifier,
        shape = RoundedCornerShape(tokens.cardCornerRadius),
        colors = CardDefaults.cardColors(
            containerColor = containerColor ?: tokens.cardColor,
            contentColor = tokens.inkColor
        ),
        border = BorderStroke(tokens.cardBorderWidth, tokens.cardBorderColor),
        elevation = CardDefaults.cardElevation(defaultElevation = tokens.cardElevation)
    ) {
        content()
    }
}

@Composable
fun CogIcon(
    tint: Color,
    modifier: Modifier = Modifier.size(20.dp)
) {
    Canvas(modifier = modifier) {
        val cx = size.width / 2f
        val cy = size.height / 2f
        val outerR = size.minDimension * 0.44f
        val innerR = size.minDimension * 0.30f
        val centerR = size.minDimension * 0.14f
        val strokeW = size.minDimension * 0.10f

        drawCircle(
            color = tint,
            radius = innerR,
            center = Offset(cx, cy),
            style = Stroke(width = strokeW)
        )
        drawCircle(
            color = tint,
            radius = centerR,
            center = Offset(cx, cy),
            style = Stroke(width = strokeW * 0.85f)
        )
        for (i in 0 until 8) {
            val angle = i * (PI / 4.0)
            val x1 = cx + (innerR * cos(angle)).toFloat()
            val y1 = cy + (innerR * sin(angle)).toFloat()
            val x2 = cx + (outerR * cos(angle)).toFloat()
            val y2 = cy + (outerR * sin(angle)).toFloat()
            drawLine(
                color = tint,
                start = Offset(x1, y1),
                end = Offset(x2, y2),
                strokeWidth = strokeW * 1.1f
            )
        }
    }
}

@Composable
fun ThemeSettingsCard(
    selectedStyleId: String,
    selectedAccentId: String,
    selectedColorModeId: String,
    onSelectStyle: (String) -> Unit,
    onSelectAccent: (String) -> Unit,
    onSelectColorMode: (String) -> Unit
) {
    val tokens = LocalWeatherThemeTokens.current
    ThemedCard {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                "Theme & Colour Palette",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
                fontFamily = if (tokens.useMonospaceHeaders) FontFamily.Monospace else FontFamily.Default
            )
            ThemeSettingsContent(
                selectedStyleId = selectedStyleId,
                selectedAccentId = selectedAccentId,
                selectedColorModeId = selectedColorModeId,
                onSelectStyle = onSelectStyle,
                onSelectAccent = onSelectAccent,
                onSelectColorMode = onSelectColorMode
            )
        }
    }
}

@Composable
fun ThemeSettingsContent(
    selectedStyleId: String,
    selectedAccentId: String,
    selectedColorModeId: String,
    onSelectStyle: (String) -> Unit,
    onSelectAccent: (String) -> Unit,
    onSelectColorMode: (String) -> Unit
) {
    val tokens = LocalWeatherThemeTokens.current
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("Mode", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("system" to "System", "light" to "Light", "dark" to "Dark").forEach { (id, label) ->
                FilterChip(
                    selected = selectedColorModeId == id,
                    onClick = { onSelectColorMode(id) },
                    label = { Text(label) }
                )
            }
        }

        Text("Visual Theme", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold)
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            ANDROID_THEME_OPTIONS.forEach { opt ->
                val active = opt.id == selectedStyleId
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(
                            if (active) tokens.palette.primary.copy(alpha = 0.14f)
                            else Color.Transparent
                        )
                        .border(
                            width = if (active) 1.5.dp else 1.dp,
                            color = if (active) tokens.palette.primary else tokens.cardBorderColor,
                            shape = RoundedCornerShape(12.dp)
                        )
                        .clickable { onSelectStyle(opt.id) }
                        .padding(horizontal = 12.dp, vertical = 9.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(Modifier.weight(1f)) {
                        Text(opt.name, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
                        Text(opt.subtitle, style = MaterialTheme.typography.bodySmall, color = tokens.mutedColor)
                    }
                    if (active) {
                        Text("Active", color = tokens.palette.primary, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        Text("Colour Palette", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold)
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            ANDROID_ACCENT_PALETTES.chunked(2).forEach { rowItems ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    rowItems.forEach { pal ->
                        val active = pal.id == selectedAccentId
                        Row(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(10.dp))
                                .border(
                                    width = if (active) 2.dp else 1.dp,
                                    color = if (active) pal.primary else tokens.cardBorderColor,
                                    shape = RoundedCornerShape(10.dp)
                                )
                                .clickable { onSelectAccent(pal.id) }
                                .padding(horizontal = 10.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(16.dp)
                                    .clip(CircleShape)
                                    .background(
                                        Brush.linearGradient(listOf(pal.primary, pal.secondary, pal.tertiary))
                                    )
                            )
                            Text(
                                pal.name,
                                style = MaterialTheme.typography.bodySmall,
                                fontWeight = if (active) FontWeight.Bold else FontWeight.Medium
                            )
                        }
                    }
                    if (rowItems.size == 1) {
                        Spacer(Modifier.weight(1f))
                    }
                }
            }
        }
    }
}

@Composable
fun ThemeSettingsDialog(
    selectedStyleId: String,
    selectedAccentId: String,
    selectedColorModeId: String,
    onSelectStyle: (String) -> Unit,
    onSelectAccent: (String) -> Unit,
    onSelectColorMode: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val tokens = LocalWeatherThemeTokens.current
    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                "Theme & Colour Style",
                fontWeight = FontWeight.Bold,
                fontFamily = if (tokens.useMonospaceHeaders) FontFamily.Monospace else FontFamily.Default
            )
        },
        text = {
            Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
                ThemeSettingsContent(
                    selectedStyleId = selectedStyleId,
                    selectedAccentId = selectedAccentId,
                    selectedColorModeId = selectedColorModeId,
                    onSelectStyle = onSelectStyle,
                    onSelectAccent = onSelectAccent,
                    onSelectColorMode = onSelectColorMode
                )
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text("Done")
            }
        }
    )
}
