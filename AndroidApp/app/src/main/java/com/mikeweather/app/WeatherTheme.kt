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
    val inkColor: Color,
    val mutedColor: Color,
    val useMonospaceHeaders: Boolean
)

val ANDROID_THEME_OPTIONS = listOf(
    AndroidThemeOption("google-2026", "2026 Google Gradient", "Luminous multi-stop gradients & airy glass"),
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
        primary = Color(0xFF1A73E8),
        secondary = Color(0xFF4285F4),
        temp = Color(0xFFE8590C),
        humidity = Color(0xFF1C7ED6),
        pressure = Color(0xFF7048E8)
    ),
    AndroidAccentPalette(
        id = "aurora-iris",
        name = "Aurora Iris",
        primary = Color(0xFF6D28D9),
        secondary = Color(0xFF06B6D4),
        temp = Color(0xFFF97316),
        humidity = Color(0xFF0284C7),
        pressure = Color(0xFF7C3AED)
    ),
    AndroidAccentPalette(
        id = "emerald-mint",
        name = "Emerald Mint",
        primary = Color(0xFF059669),
        secondary = Color(0xFF10B981),
        temp = Color(0xFFEA580C),
        humidity = Color(0xFF0D9488),
        pressure = Color(0xFF4F46E5)
    ),
    AndroidAccentPalette(
        id = "coral-sunset",
        name = "Coral Sunset",
        primary = Color(0xFFE11D48),
        secondary = Color(0xFFF97316),
        temp = Color(0xFFDC2626),
        humidity = Color(0xFF0284C7),
        pressure = Color(0xFF9333EA)
    ),
    AndroidAccentPalette(
        id = "candy-berry",
        name = "Candy Berry",
        primary = Color(0xFFDB2777),
        secondary = Color(0xFF8B5CF6),
        temp = Color(0xFFEA580C),
        humidity = Color(0xFF2563EB),
        pressure = Color(0xFF9333EA)
    ),
    AndroidAccentPalette(
        id = "amber-ochre",
        name = "Amber Ochre",
        primary = Color(0xFFB45309),
        secondary = Color(0xFFD97706),
        temp = Color(0xFFC2410C),
        humidity = Color(0xFF0F766E),
        pressure = Color(0xFF6D28D9)
    ),
    AndroidAccentPalette(
        id = "slate-mono",
        name = "Slate Mono",
        primary = Color(0xFF334155),
        secondary = Color(0xFF64748B),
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
                if (isDark) listOf(Color(0xFF12151C), Color(0xFF161A23))
                else listOf(Color(0xFFF5F3FA), Color(0xFFEEEAF6))
            ),
            cardColor = if (isDark) Color(0xFF1E232E) else Color(0xFFFCFBFF),
            cardBorderColor = if (isDark) palette.primary.copy(alpha = 0.25f) else palette.primary.copy(alpha = 0.16f),
            cardBorderWidth = 1.dp,
            cardCornerRadius = 24.dp,
            cardElevation = if (isDark) 0.dp else 2.dp,
            inkColor = if (isDark) Color(0xFFEBE8F2) else Color(0xFF1A1B24),
            mutedColor = if (isDark) Color(0xFFA0A5B8) else Color(0xFF5D6175),
            useMonospaceHeaders = false
        )

        "minimal-outline" -> WeatherThemeTokens(
            styleId = styleId,
            palette = palette,
            isDark = isDark,
            pageBackground = Brush.verticalGradient(
                if (isDark) listOf(Color(0xFF0A0D12), Color(0xFF0A0D12))
                else listOf(Color(0xFFFFFFFF), Color(0xFFFAFAFC))
            ),
            cardColor = if (isDark) Color(0xFF0D1117) else Color(0xFFFFFFFF),
            cardBorderColor = if (isDark) Color(0xFF30363D) else Color(0xFF1E293B),
            cardBorderWidth = 1.5.dp,
            cardCornerRadius = 8.dp,
            cardElevation = 0.dp,
            inkColor = if (isDark) Color(0xFFF0F6FC) else Color(0xFF0F172A),
            mutedColor = if (isDark) Color(0xFF8B949E) else Color(0xFF475569),
            useMonospaceHeaders = false
        )

        "flat-crisp" -> WeatherThemeTokens(
            styleId = styleId,
            palette = palette,
            isDark = isDark,
            pageBackground = Brush.verticalGradient(
                if (isDark) listOf(Color(0xFF10131C), Color(0xFF141824))
                else listOf(Color(0xFFF0F4F8), Color(0xFFE6EEF7))
            ),
            cardColor = if (isDark) Color(0xFF1A2030) else Color(0xFFFFFFFF),
            cardBorderColor = palette.primary.copy(alpha = if (isDark) 0.6f else 0.45f),
            cardBorderWidth = 2.dp,
            cardCornerRadius = 14.dp,
            cardElevation = 0.dp,
            inkColor = if (isDark) Color(0xFFF8FAFC) else Color(0xFF0F172A),
            mutedColor = if (isDark) Color(0xFF94A3B8) else Color(0xFF475569),
            useMonospaceHeaders = false
        )

        "textile-3d" -> WeatherThemeTokens(
            styleId = styleId,
            palette = palette,
            isDark = isDark,
            pageBackground = Brush.verticalGradient(
                if (isDark) listOf(Color(0xFF1B1917), Color(0xFF231F1D))
                else listOf(Color(0xFFF6F1EA), Color(0xFFEDE5DA))
            ),
            cardColor = if (isDark) Color(0xFF292421) else Color(0xFFFFFBF7),
            cardBorderColor = if (isDark) Color(0xFF443C36) else Color(0xFFE2D6C8),
            cardBorderWidth = 1.5.dp,
            cardCornerRadius = 26.dp,
            cardElevation = if (isDark) 4.dp else 8.dp,
            inkColor = if (isDark) Color(0xFFF7EFE6) else Color(0xFF2B2118),
            mutedColor = if (isDark) Color(0xFFB5A798) else Color(0xFF736252),
            useMonospaceHeaders = false
        )

        "retro-vintage" -> WeatherThemeTokens(
            styleId = styleId,
            palette = palette,
            isDark = isDark,
            pageBackground = Brush.verticalGradient(
                if (isDark) listOf(Color(0xFF1A1612), Color(0xFF14110E))
                else listOf(Color(0xFFF4EBD9), Color(0xFFECE0C8))
            ),
            cardColor = if (isDark) Color(0xFF241E18) else Color(0xFFFBF5E6),
            cardBorderColor = if (isDark) Color(0xFFD6B98C) else Color(0xFF3E3122),
            cardBorderWidth = 2.dp,
            cardCornerRadius = 4.dp,
            cardElevation = 0.dp,
            inkColor = if (isDark) Color(0xFFF2E6D0) else Color(0xFF2A2118),
            mutedColor = if (isDark) Color(0xFFC2AE8E) else Color(0xFF6B5944),
            useMonospaceHeaders = true
        )

        else -> WeatherThemeTokens( // google-2026
            styleId = "google-2026",
            palette = palette,
            isDark = isDark,
            pageBackground = Brush.linearGradient(
                if (isDark) listOf(Color(0xFF0C1222), Color(0xFF111A30), Color(0xFF141328))
                else listOf(
                    Color(0xFFF2F6FF),
                    palette.primary.copy(alpha = 0.08f),
                    palette.secondary.copy(alpha = 0.10f)
                )
            ),
            cardColor = if (isDark) Color(0xFF161F33) else Color(0xFFFFFFFF),
            cardBorderColor = if (isDark) palette.primary.copy(alpha = 0.28f) else palette.primary.copy(alpha = 0.18f),
            cardBorderWidth = 1.dp,
            cardCornerRadius = 20.dp,
            cardElevation = if (isDark) 0.dp else 3.dp,
            inkColor = if (isDark) Color(0xFFF1F5F9) else Color(0xFF101828),
            mutedColor = if (isDark) Color(0xFF94A3B8) else Color(0xFF526074),
            useMonospaceHeaders = false
        )
    }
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
                content()
            }
        }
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
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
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
                                                Brush.linearGradient(listOf(pal.primary, pal.secondary))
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
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text("Done")
            }
        }
    )
}
