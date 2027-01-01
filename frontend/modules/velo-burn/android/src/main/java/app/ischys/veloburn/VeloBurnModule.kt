package app.ischys.veloburn

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Handler
import android.os.Looper
import androidx.annotation.OptIn
import androidx.media3.common.Effect
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.OverlaySettings
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.BitmapOverlay
import androidx.media3.effect.OverlayEffect
import androidx.media3.effect.StaticOverlaySettings
import androidx.media3.effect.TextureOverlay
import androidx.media3.transformer.Composition
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.Effects
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.Transformer
import com.google.common.collect.ImmutableList
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.File
import java.util.Locale
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** One rep as it appears in the video: when, its mean velocity, and the set's loss band by then. */
class RepMark : Record {
  @Field var t: Double = 0.0
  @Field var v: Double = 0.0
  @Field var band: String = "fresh"
}

class BurnSpec : Record {
  @Field var exercise: String = ""
  @Field var load: String = ""
  @Field var reps: List<RepMark> = emptyList()
}

/**
 * Re-encodes a set video with the velocity card drawn into every frame, the same
 * card the app shows over playback: exercise, load, rep count, the latest rep's
 * mean velocity (coloured by the set's velocity loss) and the reps so far.
 *
 * Media3 Transformer does the decode / draw / encode on the phone's hardware
 * codecs; the audio track is kept as it is.
 */
@OptIn(markerClass = [UnstableApi::class])
class VeloBurnModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  // Held so the running export isn't collected.
  private var running: Transformer? = null

  override fun definition() = ModuleDefinition {
    Name("VeloBurn")

    AsyncFunction("burn") { input: String, output: String, spec: BurnSpec, promise: Promise ->
      val ctx = context
      // Transformer must be built and started on a thread with a Looper.
      Handler(Looper.getMainLooper()).post {
        try {
          start(ctx, input, output, spec, promise)
        } catch (e: Throwable) {
          running = null
          promise.reject(CodedException("E_BURN", e.message ?: "Could not start the export", e))
        }
      }
    }
  }

  private fun start(ctx: Context, input: String, output: String, spec: BurnSpec, promise: Promise) {
    val outPath = if (output.startsWith("file:")) Uri.parse(output).path ?: output else output
    File(outPath).parentFile?.mkdirs()
    File(outPath).delete()

    val (w, h) = displaySize(ctx, input)
    val overlay = VelocityCard(spec, w, h)
    val effects = Effects(
      emptyList(),
      listOf<Effect>(OverlayEffect(ImmutableList.of<TextureOverlay>(overlay))),
    )
    val item = EditedMediaItem.Builder(MediaItem.fromUri(Uri.parse(input)))
      .setEffects(effects)
      .build()

    val transformer = Transformer.Builder(ctx)
      .setVideoMimeType(MimeTypes.VIDEO_H264)
      .addListener(object : Transformer.Listener {
        override fun onCompleted(composition: Composition, exportResult: ExportResult) {
          running = null
          promise.resolve("file://$outPath")
        }

        override fun onError(composition: Composition, exportResult: ExportResult, exportException: ExportException) {
          running = null
          File(outPath).delete()
          promise.reject(CodedException("E_BURN", exportException.message ?: "The export failed", exportException))
        }
      })
      .build()
    running = transformer
    transformer.start(item, outPath)
  }

  /** The video's size as it is shown (rotation applied), which is what effects draw on. */
  private fun displaySize(ctx: Context, input: String): Pair<Int, Int> {
    val r = MediaMetadataRetriever()
    return try {
      r.setDataSource(ctx, Uri.parse(input))
      val w = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toIntOrNull() ?: 1080
      val h = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toIntOrNull() ?: 1920
      val rot = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)?.toIntOrNull() ?: 0
      if (rot == 90 || rot == 270) Pair(h, w) else Pair(w, h)
    } catch (e: Throwable) {
      Pair(1080, 1920)
    } finally {
      try { r.release() } catch (_: Throwable) {}
    }
  }
}

/** The card, one bitmap per rep count (it only changes when a rep lands). */
@OptIn(markerClass = [UnstableApi::class])
private class VelocityCard(private val spec: BurnSpec, frameW: Int, frameH: Int) : BitmapOverlay() {
  private val reps = spec.reps.sortedBy { it.t }
  private val cache = HashMap<Int, Bitmap>()

  // Sized against the frame's short side: on a 1080-wide portrait video the card
  // is about as wide, relative to the frame, as it looks over playback.
  private val s = min(frameW, frameH) / 400f

  // Bottom-left, above where a player's controls would sit.
  private val settings: OverlaySettings = StaticOverlaySettings.Builder()
    .setOverlayFrameAnchor(-1f, -1f)
    .setBackgroundFrameAnchor(-0.93f, -0.72f)
    .build()

  override fun getOverlaySettings(presentationTimeUs: Long): OverlaySettings = settings

  override fun getBitmap(presentationTimeUs: Long): Bitmap {
    val t = presentationTimeUs / 1_000_000.0
    var n = 0
    while (n < reps.size && reps[n].t <= t) n++
    return cache.getOrPut(n) { draw(n) }
  }

  private fun band(name: String): Int = when (name) {
    "working" -> Color.rgb(0xFF, 0xC2, 0x4B)
    "grinding" -> Color.rgb(0xFF, 0x4D, 0x4D)
    else -> Color.rgb(0x2D, 0xD8, 0x81)
  }

  private fun paint(size: Float, color: Int, mono: Boolean, bold: Boolean) = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    textSize = size * s
    this.color = color
    typeface = Typeface.create(if (mono) Typeface.MONOSPACE else Typeface.SANS_SERIF, if (bold) Typeface.BOLD else Typeface.NORMAL)
    textAlign = Paint.Align.CENTER
  }

  private fun draw(n: Int): Bitmap {
    val grey = Color.rgb(0x97, 0x97, 0x9E)
    val white = Color.rgb(0xF4, 0xF4, 0xF5)
    val last = if (n > 0) reps[n - 1] else null

    val pExercise = paint(13f, grey, mono = false, bold = false)
    val pLoad = paint(19f, white, mono = true, bold = true)
    val pVel = paint(52f, if (last != null) band(last.band) else white, mono = true, bold = true)
    val pCap = paint(12f, grey, mono = false, bold = false)
    val pList = paint(15f, white, mono = true, bold = true).apply {
      textAlign = Paint.Align.LEFT
      setShadowLayer(4f * s, 0f, 0f, Color.argb(204, 0, 0, 0))
    }

    val exercise = ellipsize(spec.exercise, pExercise, 190f * s)
    val loadLine = buildString {
      append(spec.load)
      if (n > 0) append(if (spec.load.isNotEmpty()) "  ·  rep $n" else "rep $n")
    }
    val vel = last?.let { String.format(Locale.US, "%.2f", it.v) } ?: "-.--"
    val caption = "Mean velocity (m/s)"
    val list = if (n > 1) reps.take(n).mapIndexed { i, r -> "${i + 1}) ${String.format(Locale.US, "%.2f", r.v)} m/s" } else emptyList()

    val padX = 16f * s
    val padY = 10f * s
    val cardW = max(
      160f * s,
      listOf(exercise, loadLine, vel, caption).zip(listOf(pExercise, pLoad, pVel, pCap))
        .maxOf { (txt, p) -> p.measureText(txt) } + padX * 2,
    )
    val lines = listOf(
      Pair(if (exercise.isNotEmpty()) 18f * s else 0f, pExercise),
      Pair(if (loadLine.isNotEmpty()) 25f * s else 0f, pLoad),
      Pair(60f * s, pVel),
      Pair(17f * s, pCap),
    )
    val cardH = padY * 2 + lines.sumOf { it.first.toDouble() }.toFloat()
    val listLineH = 20f * s
    val listH = if (list.isEmpty()) 0f else 8f * s + list.size * listLineH
    val listW = if (list.isEmpty()) 0f else list.maxOf { pList.measureText(it) } + 8f * s

    val bw = max(cardW, listW).roundToInt().coerceAtLeast(1)
    val bh = (cardH + listH).roundToInt().coerceAtLeast(1)
    val bmp = Bitmap.createBitmap(bw, bh, Bitmap.Config.ARGB_8888)
    val c = Canvas(bmp)

    val bg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(209, 10, 10, 11) }
    c.drawRoundRect(RectF(0f, 0f, cardW, cardH), 14f * s, 14f * s, bg)

    var y = padY
    val texts = listOf(exercise, loadLine, vel, caption)
    for ((i, line) in lines.withIndex()) {
      val (h, p) = line
      if (h == 0f) continue
      // Baseline: centre the glyphs in their line box.
      val fm = p.fontMetrics
      val base = y + h / 2f - (fm.ascent + fm.descent) / 2f
      c.drawText(texts[i], cardW / 2f, base, p)
      y += h
    }

    var ly = cardH + 8f * s
    for (txt in list) {
      val fm = pList.fontMetrics
      c.drawText(txt, 2f * s, ly + listLineH / 2f - (fm.ascent + fm.descent) / 2f, pList)
      ly += listLineH
    }
    return bmp
  }

  private fun ellipsize(text: String, p: Paint, maxW: Float): String {
    if (p.measureText(text) <= maxW) return text
    var end = text.length
    while (end > 0 && p.measureText(text.substring(0, end) + "…") > maxW) end--
    return text.substring(0, end) + "…"
  }
}
