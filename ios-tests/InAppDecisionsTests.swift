import XCTest
@testable import HeraldReactNativeLogic

final class InAppDecisionsTests: XCTestCase {
  func testFirstOfferAsksJSOnceAndAnswersLater() {
    var d = InAppDecisions<String>()
    XCTAssertTrue(d.offer("m1") == (nil, true))
    XCTAssertTrue(d.offer("m1") == (nil, false))  // asked again while JS hasn't answered: no second event
  }

  func testStoredChoiceIsAppliedOnceOnNextOffer() {
    var d = InAppDecisions<String>()
    _ = d.offer("m1")
    XCTAssertTrue(d.answer("m1", "display"))
    XCTAssertTrue(d.offer("m1") == ("display", false))
    XCTAssertTrue(d.offer("m1") == (nil, true))  // used up: a later occurrence asks JS again
  }

  func testLaterAsksAgainOnNextOffer() {
    var d = InAppDecisions<String>()
    _ = d.offer("m1")
    XCTAssertFalse(d.answer("m1", nil))
    XCTAssertTrue(d.offer("m1") == (nil, true))
  }

  func testResetForgetsEverything() {
    var d = InAppDecisions<String>()
    _ = d.offer("m1")
    _ = d.answer("m2", "discard")
    d.reset()
    XCTAssertTrue(d.offer("m1") == (nil, true))
    XCTAssertTrue(d.offer("m2") == (nil, true))
  }
}
