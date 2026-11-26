/// JS's answers for in-app messages, keyed by message id. Kept free of HeraldSDK types so it unit-tests
/// on its own (`swift test` in sdks/react-native). Main actor only, through `InAppHandler`.
struct InAppDecisions<Choice> {
  /// Messages sent to JS and not answered yet.
  private var asked = Set<String>()
  /// Answers to apply the next time the SDK offers that message.
  private var choices: [String: Choice] = [:]

  /// The SDK offers message `id`. Returns JS's stored answer (once), else nil, meaning "later";
  /// `ask` is true only the first time, when JS must be asked.
  mutating func offer(_ id: String) -> (stored: Choice?, ask: Bool) {
    if let choice = choices.removeValue(forKey: id) { return (choice, false) }
    return (nil, asked.insert(id).inserted)
  }

  /// JS answered; nil means "later" (JS is asked again on the next offer). Returns true when the
  /// SDK should offer the message again now (`showNext`).
  mutating func answer(_ id: String, _ choice: Choice?) -> Bool {
    asked.remove(id)
    guard let choice else { return false }
    choices[id] = choice
    return true
  }

  mutating func reset() {
    asked.removeAll()
    choices.removeAll()
  }
}
