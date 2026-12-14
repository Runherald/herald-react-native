import Combine
import Foundation
import HeraldSDK
import HeraldUI
import UIKit

/// The Swift side of the HeraldReactNative TurboModule. `HeraldReactNative.mm` forwards each call here.
/// Objects arrive and leave as JSON strings.
@objc(HeraldRNImpl)
public final class HeraldRNImpl: NSObject {
  private let emitCards: (String) -> Void
  private var cardsSubscription: AnyCancellable?
  private var inAppHandler: InAppHandler?

  @objc public init(emitCards: @escaping (String) -> Void, emitInAppMessage: @escaping (String) -> Void) {
    self.emitCards = emitCards
    super.init()
    DispatchQueue.main.async {
      MainActor.assumeIsolated {
        self.inAppHandler = InAppHandler(emit: emitInAppMessage)
        self.cardsSubscription = Herald.shared.contentCards.$cards.sink { [weak self] cards in
          self?.emitCards(Self.json(cards.map(Self.cardObject)))
        }
      }
    }
  }

  @objc public func configure(_ appKey: String, endpoint: String, optionsJson: String) {
    guard let url = URL(string: endpoint) else {
      NSLog("[Herald] configure: endpoint is not a URL; ignored")
      return
    }
    let o = Self.object(optionsJson)
    var config = HeraldConfiguration(appKey: appKey, endpoint: url)
    if let v = o["deviceDataCollection"] as? String, let value = DeviceDataCollection(rawValue: v) {
      config.deviceDataCollection = value
    }
    if let v = o["flushInterval"] as? Double { config.flushInterval = v }
    if let v = o["flushAt"] as? Int { config.flushAt = v }
    if let v = o["foregroundSessionTimeout"] as? Double { config.foregroundSessionTimeout = v }
    if let v = o["backgroundSessionTimeout"] as? Double { config.backgroundSessionTimeout = v }
    if let v = o["inAppMinimumInterval"] as? Double { config.inAppMinimumInterval = v }
    if let v = o["maxQueuedEventAge"] as? Double { config.maxQueuedEventAge = v }
    if let v = o["logLevel"] as? String {
      let levels: [String: HeraldLogLevel] = [
        "none": .none, "error": .error, "warning": .warning, "info": .info, "debug": .debug,
      ]
      if let level = levels[v] { config.logLevel = level }
    }
    if let v = o["trackLifecycleEvents"] as? Bool { config.trackLifecycleEvents = v }
    if let v = o["trackDeepLinks"] as? Bool { config.trackDeepLinks = v }
    if let v = o["trackDeepLinkQuery"] as? Bool { config.trackDeepLinkQuery = v }
    if let v = o["trackExternalPushes"] as? Bool { config.trackExternalPushes = v }
    if let v = o["crashReports"] as? Bool { config.crashReports = v }
    Herald.configure(config)
    DispatchQueue.main.async {
      MainActor.assumeIsolated {
        if Herald.shared.inAppMessagePresenter == nil { Herald.useDefaultInAppUI() }
      }
    }
  }

  @objc public func identify(_ userId: String, traitsJson: String) {
    Herald.shared.identify(userId: userId, traits: Self.values(traitsJson))
  }

  @objc public func setUserToken(_ token: String?) { Herald.shared.setUserToken(token) }
  @objc public func reset() { Herald.shared.reset() }
  @objc public func heraldId() -> String? { Herald.shared.heraldId }
  @objc public func experience(_ key: String) -> String? {
    Herald.shared.experience(key).flatMap { try? JSONEncoder().encode($0) }.map { String(decoding: $0, as: UTF8.self) }
  }

  @objc public func track(_ event: String, propertiesJson: String, schemaVersion: String?) {
    Herald.shared.track(event, properties: Self.values(propertiesJson), schemaVersion: schemaVersion)
  }

  @objc public func screen(_ name: String, propertiesJson: String) {
    Herald.shared.screen(name, properties: Self.values(propertiesJson))
  }

  @objc public func trackPurchase(
    _ productId: String, price: Double, currency: String, quantity: Double, propertiesJson: String
  ) {
    Herald.shared.trackPurchase(
      // Int(exactly:) is nil for NaN, infinity or a fraction: 0 then makes the SDK log and skip the event.
      productId: productId, price: price, currency: currency, quantity: Int(exactly: quantity) ?? 0,
      properties: Self.values(propertiesJson)
    )
  }

  @objc public func setAttributes(_ attributesJson: String) {
    Herald.shared.setAttributes(Self.values(attributesJson))
  }

  @objc public func setEmail(_ email: String?) { Herald.shared.setEmail(email) }
  @objc public func setPhone(_ phone: String?) { Herald.shared.setPhone(phone) }

  @objc public func setSubscription(_ channel: String, state: String) {
    guard let channel = SubscriptionChannel(rawValue: channel), let state = SubscriptionState(rawValue: state) else {
      NSLog("[Herald] setSubscription: unknown channel or state; ignored")
      return
    }
    Herald.shared.setSubscription(channel, state)
  }

  @objc public func requestPushAuthorization(_ completion: @escaping (Bool) -> Void) {
    Task { completion(await Herald.shared.requestPushAuthorization()) }
  }

  /// The APNs device token as hex.
  @objc public func setPushToken(_ hex: String) {
    var data = Data()
    var index = hex.startIndex
    while index < hex.endIndex {
      let next = hex.index(index, offsetBy: 2, limitedBy: hex.endIndex) ?? hex.endIndex
      guard let byte = UInt8(hex[index..<next], radix: 16), hex.distance(from: index, to: next) == 2 else {
        NSLog("[Herald] setPushToken: not a hex APNs token; ignored")
        return
      }
      data.append(byte)
      index = next
    }
    Herald.shared.setPushToken(data)
  }

  @objc public func flush() { Herald.shared.flush() }
  @objc public func setEnabled(_ enabled: Bool) { Herald.shared.setEnabled(enabled) }
  @objc public func isEnabled() -> Bool { Herald.shared.isEnabled }
  @objc public func wipeData() { Herald.shared.wipeData() }

  @objc public func refreshContentCards() { Herald.shared.refreshContentCards() }

  @objc public func contentCards(_ completion: @escaping (String) -> Void) {
    DispatchQueue.main.async {
      MainActor.assumeIsolated {
        completion(Self.json(Herald.shared.contentCards.cards.map(Self.cardObject)))
      }
    }
  }

  /// A card the SDK no longer has is ignored, as the native SDK does.
  private func withCard(_ id: String, _ body: @escaping (ContentCard) -> Void) {
    DispatchQueue.main.async {
      MainActor.assumeIsolated {
        if let card = Herald.shared.contentCards.cards.first(where: { $0.id == id }) { body(card) }
      }
    }
  }

  @objc public func logContentCardImpression(_ id: String) { withCard(id) { Herald.shared.logImpression($0) } }
  @objc public func logContentCardClick(_ id: String) { withCard(id) { Herald.shared.logClick($0) } }
  @objc public func logContentCardDismissal(_ id: String) { withCard(id) { Herald.shared.logDismissal($0) } }

  @objc public func banner(_ placement: String, completion: @escaping (String) -> Void) {
    DispatchQueue.main.async {
      MainActor.assumeIsolated {
        completion(Herald.shared.banner(for: placement).map { Self.json(Self.bannerObject($0)) } ?? "null")
      }
    }
  }

  /// A banner the SDK no longer has is ignored, as for cards.
  private func withBanner(_ id: String, _ body: @escaping (Banner) -> Void) {
    DispatchQueue.main.async {
      MainActor.assumeIsolated {
        if let banner = Herald.shared.banners.banners.first(where: { $0.id == id }) { body(banner) }
      }
    }
  }

  @objc public func logBannerImpression(_ id: String) { withBanner(id) { Herald.shared.logImpression($0) } }
  @objc public func logBannerClick(_ id: String) { withBanner(id) { Herald.shared.logClick($0) } }

  @objc public func setInAppMessageHandlerEnabled(_ enabled: Bool) {
    DispatchQueue.main.async {
      MainActor.assumeIsolated {
        guard let handler = self.inAppHandler else { return }
        handler.decisions.reset()
        Herald.shared.inAppMessageDelegate = enabled ? handler : nil
      }
    }
  }

  @objc public func setInAppMessageDisplayChoice(_ messageId: String, choice: String) {
    DispatchQueue.main.async {
      MainActor.assumeIsolated {
        guard let handler = self.inAppHandler else { return }
        // "later" leaves it pending: the SDK offers it again and JS is asked again. Anything else
        // that isn't "discard" shows it, as a throwing delegate does.
        let decision: InAppMessageDisplayChoice? = choice == "later" ? nil : (choice == "discard" ? .discard : .display)
        if handler.decisions.answer(messageId, decision) { Herald.shared.showNext() }
      }
    }
  }

  @objc public func showNext() { Herald.shared.showNext() }

  @objc public func registerAnchor(_ id: String, x: Double, y: Double, width: Double, height: Double) {
    DispatchQueue.main.async {
      MainActor.assumeIsolated { AnchorProxies.set(id, CGRect(x: x, y: y, width: width, height: height)) }
    }
  }

  @objc public func unregisterAnchor(_ id: String) {
    DispatchQueue.main.async { MainActor.assumeIsolated { AnchorProxies.remove(id) } }
  }

  // MARK: - JSON

  private static func object(_ json: String) -> [String: Any] {
    (try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [String: Any] ?? [:]
  }

  private static func values(_ json: String) -> [String: HeraldValue] {
    (try? JSONDecoder().decode([String: HeraldValue].self, from: Data(json.utf8))) ?? [:]
  }

  static func json(_ value: Any) -> String {
    guard let data = try? JSONSerialization.data(withJSONObject: value) else { return "null" }
    return String(decoding: data, as: UTF8.self)
  }

  private static func ms(_ date: Date?) -> Any {
    date.map { ($0.timeIntervalSince1970 * 1000).rounded() } ?? NSNull()
  }

  static func bannerObject(_ banner: Banner) -> [String: Any] {
    [
      "id": banner.id,
      "placement": banner.placement,
      "title": banner.title ?? NSNull(),
      "body": banner.body ?? NSNull(),
      "imageUrl": banner.imageUrl?.absoluteString ?? NSNull(),
      "cta": banner.cta ?? NSNull(),
      "url": banner.url?.absoluteString ?? NSNull(),
      "expiresAt": ms(banner.expiresAt),
      "decisionId": banner.decisionId ?? NSNull(),
    ]
  }

  static func cardObject(_ card: ContentCard) -> [String: Any] {
    let extras = (try? JSONEncoder().encode(card.extras)).flatMap { try? JSONSerialization.jsonObject(with: $0) }
    return [
      "id": card.id,
      "type": card.type.rawValue,
      "title": card.title ?? NSNull(),
      "body": card.body ?? NSNull(),
      "imageUrl": card.imageUrl?.absoluteString ?? NSNull(),
      "cta": card.cta ?? NSNull(),
      "url": card.url?.absoluteString ?? NSNull(),
      "extras": extras ?? [String: Any](),
      "pinned": card.pinned,
      "dismissible": card.dismissible,
      "categories": card.categories,
      "createdAt": ms(card.createdAt),
      "expiresAt": ms(card.expiresAt),
      "viewed": card.viewed,
      "clicked": card.clicked,
      "dismissed": card.dismissed,
      "decisionId": card.decisionId ?? NSNull(),
      "videoUrl": card.videoUrl?.absoluteString ?? NSNull(),
      "videoPosterUrl": card.videoPosterUrl?.absoluteString ?? NSNull(),
      "videoAutoplay": card.videoAutoplay,
      "credit": card.credit.map {
        [
          "name": $0.name,
          "profileUrl": $0.profileUrl?.absoluteString ?? NSNull(),
          "sourceUrl": $0.sourceUrl?.absoluteString ?? NSNull(),
        ] as [String: Any]
      } ?? NSNull(),
    ]
  }

  static func messageObject(_ message: InAppMessage) -> [String: Any] {
    let buttons: [[String: Any]] = message.content.buttons.map { button in
      let action: String
      switch button.action {
      case .close: action = "close"
      case .deeplink: action = "deeplink"
      case .url: action = "url"
      }
      return ["id": button.id, "text": button.text, "action": action, "url": button.action.url?.absoluteString ?? NSNull()]
    }
    return [
      "id": message.id,
      "type": message.type.rawValue,
      "priority": message.priority,
      "expiresAt": ms(message.expiresAt),
      "decisionId": message.decisionId ?? NSNull(),
      "content": [
        "header": message.content.header ?? NSNull(),
        "body": message.content.body ?? NSNull(),
        "imageUrl": message.content.imageUrl?.absoluteString ?? NSNull(),
        "videoUrl": message.content.videoUrl?.absoluteString ?? NSNull(),
        "html": message.content.html ?? NSNull(),
        "buttons": buttons,
      ] as [String: Any],
    ]
  }
}

/// Asks JS about each message: answers `.later` at once, then applies JS's answer when the SDK offers
/// the message again (`showNext`). Main actor only.
@MainActor
final class InAppHandler: InAppMessageDelegate {
  var decisions = InAppDecisions<InAppMessageDisplayChoice>()
  private let emit: (String) -> Void

  init(emit: @escaping (String) -> Void) { self.emit = emit }

  func shouldDisplay(_ message: InAppMessage) -> InAppMessageDisplayChoice {
    let offer = decisions.offer(message.id)
    if let stored = offer.stored { return stored }
    if offer.ask { emit(HeraldRNImpl.json(HeraldRNImpl.messageObject(message))) }
    return .later
  }
}

/// Invisible stand-ins for anchors that React Native draws: laid over the app's window at the JS view's rect, they
/// never take touches, and HeraldUI's tooltip points at them through the native `registerAnchor`. Removing one takes
/// the anchor off screen (the SDK holds it weakly and needs a window).
@MainActor
enum AnchorProxies {
  private static var views: [String: UIView] = [:]

  /// `frame` in window points.
  static func set(_ id: String, _ frame: CGRect) {
    guard let window = appWindow else { return }
    let view = views[id] ?? UIView()
    view.isUserInteractionEnabled = false
    view.frame = frame
    if view.superview !== window { window.addSubview(view) }
    views[id] = view
    // Every update: a tooltip that waited while the anchor was off screen is offered again.
    Herald.registerAnchor(id, view)
  }

  static func remove(_ id: String) { views.removeValue(forKey: id)?.removeFromSuperview() }

  /// The app's own window in the foreground scene (any scene while launching), not Herald's message overlay (one level above).
  private static var appWindow: UIWindow? {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    let scene = scenes.first { $0.activationState == .foregroundActive } ?? scenes.first
    return scene?.windows.first { $0.windowLevel == .normal && !$0.isHidden }
  }
}
