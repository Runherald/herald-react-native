package com.herald.reactnative

import com.herald.sdk.ContentCard
import com.herald.sdk.ContentCardType
import com.herald.sdk.DeviceDataCollection
import com.herald.sdk.HeraldOptions
import com.herald.sdk.InAppDisplayDecision
import com.herald.sdk.LogLevel
import com.herald.sdk.MediaCredit
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class HeraldReactNativeModuleTest {
  private fun options(json: String) = HeraldReactNativeModule.options(JSONObject(json))

  @Test
  fun absentKeysKeepTheSdkDefaults() {
    val defaults = HeraldOptions()
    val o = options("{}")
    assertEquals(defaults, o)
    assertNull(o.foregroundSessionTimeoutMinutes)
  }

  @Test
  fun secondsBecomeWholeMinutesAndDaysRoundedUp() {
    val o = options("""{"foregroundSessionTimeout":90,"backgroundSessionTimeout":600,"maxQueuedEventAge":86401,"flushInterval":5,"flushAt":3,"inAppMinimumInterval":12}""")
    assertEquals(2L, o.foregroundSessionTimeoutMinutes)
    assertEquals(10L, o.backgroundSessionTimeoutMinutes)
    assertEquals(2L, o.maxQueuedEventAgeDays)
    assertEquals(5L, o.flushIntervalSeconds)
    assertEquals(3, o.flushAt)
    assertEquals(12L, o.inAppMinimumIntervalSeconds)
  }

  @Test
  fun enumsMapAndUnknownValuesAreIgnored() {
    val o = options("""{"deviceDataCollection":"minimal","logLevel":"warning","trackDeepLinkQuery":true,"trackLifecycleEvents":false}""")
    assertEquals(DeviceDataCollection.MINIMAL, o.deviceDataCollection)
    assertEquals(LogLevel.WARN, o.logLevel)
    assertTrue(o.trackDeepLinkQuery)
    assertFalse(o.trackLifecycleEvents)
    val bad = options("""{"deviceDataCollection":"full","logLevel":"loud"}""")
    assertEquals(HeraldOptions().deviceDataCollection, bad.deviceDataCollection)
    assertEquals(HeraldOptions().logLevel, bad.logLevel)
  }

  @Test
  fun anchorRectInDpBecomesWindowPixels() {
    val px = HeraldReactNativeModule.pixels(12.0, 340.5, 96.0, 44.0, 2.75f)
    assertEquals(listOf(33, 936, 264, 121), px.toList())
  }

  @Test
  fun anchorProxySitsAtTheContentViewOffsetFromTheLeftEvenInRtl() {
    // A content view 63 px below the window's top (status bar, not edge to edge) and 0 px from its left.
    val p = AnchorProxies.params(intArrayOf(33, 936, 264, 121), 0, 63)
    assertEquals(android.view.Gravity.TOP or android.view.Gravity.LEFT, p.gravity)
    assertEquals(33, p.leftMargin)
    assertEquals(999, p.topMargin)
  }

  @Test
  fun propertiesParseIntoNestedMaps() {
    val m = HeraldReactNativeModule.map("""{"a":1,"b":null,"c":["x"],"d":{"e":true}}""")
    assertEquals(1, m["a"])
    assertTrue(m.containsKey("b") && m["b"] == null)
    assertEquals(listOf("x"), m["c"])
    assertEquals(mapOf("e" to true), m["d"])
  }

  @Test
  fun cardsUseTheJsShapeWithNulls() {
    val card = ContentCard(
      id = "c1", type = ContentCardType.CAPTIONED_IMAGE, title = "T", body = null, imageUrl = null, cta = null,
      url = "app://x", extras = mapOf("k" to "v"), pinned = true, dismissible = false, categories = listOf("news"),
      createdAt = 1000L, expiresAt = null, viewed = false, clicked = true, dismissed = false, decisionId = "d1",
      credit = MediaCredit("Ana", null, "https://s"),
    )
    val json = JSONArray(HeraldReactNativeModule.cardsJson(listOf(card))).getJSONObject(0)
    assertEquals("captioned_image", json.getString("type"))
    assertTrue(json.isNull("body"))
    assertTrue(json.isNull("expiresAt"))
    assertEquals(1000L, json.getLong("createdAt"))
    assertEquals("v", json.getJSONObject("extras").getString("k"))
    assertEquals("news", json.getJSONArray("categories").getString(0))
    assertEquals("Ana", json.getJSONObject("credit").getString("name"))
    assertTrue(json.getJSONObject("credit").isNull("profileUrl"))
    assertFalse(json.getBoolean("videoAutoplay"))
  }

  @Test
  fun jsChoicesMapToDecisions() {
    assertNull(HeraldReactNativeModule.decision("later"))
    assertEquals(InAppDisplayDecision.DISCARD, HeraldReactNativeModule.decision("discard"))
    assertEquals(InAppDisplayDecision.DISPLAY, HeraldReactNativeModule.decision("display"))
    assertEquals(InAppDisplayDecision.DISPLAY, HeraldReactNativeModule.decision("nonsense"))
  }

  @Test
  fun firstOfferAsksJsOnce() {
    val d = InAppDecisions<String>()
    assertEquals(null to true, d.offer("m1"))
    assertEquals(null to false, d.offer("m1"))
  }

  @Test
  fun storedChoiceIsAppliedOnceOnNextOffer() {
    val d = InAppDecisions<String>()
    d.offer("m1")
    assertTrue(d.answer("m1", "display"))
    assertEquals("display" to false, d.offer("m1"))
    assertEquals(null to true, d.offer("m1"))
  }

  @Test
  fun laterAsksAgainAndResetForgets() {
    val d = InAppDecisions<String>()
    d.offer("m1")
    assertFalse(d.answer("m1", null))
    assertEquals(null to true, d.offer("m1"))
    d.answer("m2", "discard")
    d.reset()
    assertEquals(null to true, d.offer("m1"))
    assertEquals(null to true, d.offer("m2"))
  }

  // Audit 2026-12-22: `identify(id, null)` in plain JavaScript crashed the app.
  @Test
  fun jsonThatIsNotAnObjectIsEmpty() {
    for (json in listOf("null", "[1]", "", "{")) assertEquals(json, emptyMap<String, Any?>(), HeraldReactNativeModule.map(json))
    assertEquals(HeraldOptions(), HeraldReactNativeModule.options(HeraldReactNativeModule.parse("null")))
  }
}
