package com.herald.reactnative

/** JS's answers for in-app messages, keyed by message id. Main thread only; mirrors iOS `InAppDecisions`. */
internal class InAppDecisions<T : Any> {
  /** Messages sent to JS and not answered yet. */
  private val asked = HashSet<String>()

  /** Answers to apply the next time the SDK offers that message. */
  private val choices = HashMap<String, T>()

  /** The SDK offers message [id]: JS's stored answer (once), else null, meaning "later". [ask] is true only the first time. */
  fun offer(id: String): Pair<T?, Boolean> {
    choices.remove(id)?.let { return it to false }
    return null to asked.add(id)
  }

  /** JS answered; null means "later". Returns true when the SDK should offer the message again now (showNext). */
  fun answer(id: String, choice: T?): Boolean {
    asked.remove(id)
    if (choice == null) return false
    choices[id] = choice
    return true
  }

  fun reset() {
    asked.clear()
    choices.clear()
  }
}
