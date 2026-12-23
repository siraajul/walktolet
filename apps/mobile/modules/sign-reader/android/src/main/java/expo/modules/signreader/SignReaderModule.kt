package expo.modules.signreader

import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Text recognition with ML Kit's bundled model. Nothing leaves the phone. */
class SignReaderModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SignReader")

    AsyncFunction("readLines") { uri: Uri, promise: Promise ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      val image = InputImage.fromFilePath(context, uri)
      val reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)

      reader.process(image)
        .addOnSuccessListener { text ->
          promise.resolve(text.textBlocks.flatMap { block -> block.lines.map { it.text } })
        }
        .addOnFailureListener { promise.reject(CodedException("The photo could not be read", it)) }
        .addOnCompleteListener { reader.close() }
    }
  }
}
