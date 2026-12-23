import ExpoModulesCore
import UIKit
import Vision

/// Text recognition with Apple's Vision. Nothing leaves the phone.
public class SignReaderModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SignReader")

    AsyncFunction("readLines") { (uri: URL) throws -> [String] in
      let data = try Data(contentsOf: uri)
      guard let image = UIImage(data: data), let pixels = image.cgImage else {
        throw UnreadablePhotoException()
      }

      let request = VNRecognizeTextRequest()
      request.recognitionLevel = .accurate
      // Correction turns phone numbers and "Tk" into dictionary words.
      request.usesLanguageCorrection = false

      let handler = VNImageRequestHandler(
        cgImage: pixels,
        orientation: CGImagePropertyOrientation(image.imageOrientation)
      )
      try handler.perform([request])
      return (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
    }
  }
}

internal final class UnreadablePhotoException: Exception, @unchecked Sendable {
  override var reason: String { "The photo could not be opened" }
}

private extension CGImagePropertyOrientation {
  init(_ orientation: UIImage.Orientation) {
    switch orientation {
    case .down: self = .down
    case .left: self = .left
    case .right: self = .right
    case .upMirrored: self = .upMirrored
    case .downMirrored: self = .downMirrored
    case .leftMirrored: self = .leftMirrored
    case .rightMirrored: self = .rightMirrored
    default: self = .up
    }
  }
}
