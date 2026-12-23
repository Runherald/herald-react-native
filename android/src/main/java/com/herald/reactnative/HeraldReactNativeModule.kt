package com.herald.reactnative

import android.Manifest
import android.app.Activity
import android.content.pm.PackageManager
import android.os.Build
import android.util.Log
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.UiThreadUtil
import com.herald.sdk.Banner
import com.herald.sdk.ContentCard
import com.herald.sdk.DeviceDataCollection
import com.herald.sdk.Herald
import com.herald.sdk.HeraldOptions
import com.herald.sdk.InAppDisplayDecision
import com.herald.sdk.InAppMessage
import com.herald.sdk.InAppMessageDelegate
import com.herald.sdk.LogLevel
import com.herald.sdk.SubscriptionChannel
import com.herald.sdk.SubscriptionState
import com.herald.ui.HeraldInAppPresenter
import com.herald.ui.registerAnchor
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import kotlin.math.roundToInt

class HeraldReactNativeModule(reactContext: ReactApplicationContext) :
  NativeHeraldReactNativeSpec(reactContext), LifecycleEventListener {

  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

  private val decisions = InAppDecisions<InAppDisplayDecision>() // main thread only
  private val delegate = InAppMessageDelegate { message ->
    val (stored, ask) = decisions.offer(message.id)
    if (stored != null) return@InAppMessageDelegate stored
    if (ask) emitOnInAppMessage(messageJson(message).toString())
    InAppDisplayDecision.LATER
  }

  private var pushPromise: Promise? = null

  override fun initialize() {
    super.initialize()
    reactApplicationContext.addLifecycleEventListener(this)
    scope.launch { Herald.contentCards.collect { emitOnContentCardsChanged(cardsJson(it)) } }
  }

  override fun invalidate() {
    scope.cancel()
    pushPromise?.resolve(false)
    pushPromise = null
    reactApplicationContext.removeLifecycleEventListener(this)
    UiThreadUtil.runOnUiThread { if (Herald.inAppMessageDelegate === delegate) Herald.inAppMessageDelegate = null }
    super.invalidate()
  }

  override fun configure(appKey: String, endpoint: String, optionsJson: String) {
    Herald.configure(reactApplicationContext.applicationContext, appKey, endpoint, options(parse(optionsJson)))
    UiThreadUtil.runOnUiThread {
      if (Herald.inAppMessagePresenter == null) HeraldInAppPresenter.install()
    }
  }

  override fun identify(userId: String, traitsJson: String) = Herald.identify(userId, map(traitsJson))
  override fun setUserToken(token: String?) = Herald.setUserToken(token)
  override fun reset() = Herald.reset()
  override fun getHeraldId(): String? = Herald.heraldId
  override fun getExperience(key: String): String? = Herald.experience(key)?.let { JSONObject(it).toString() }

  override fun track(event: String, propertiesJson: String, schemaVersion: String?) =
    Herald.track(event, map(propertiesJson), schemaVersion)

  override fun screen(name: String, propertiesJson: String) = Herald.screen(name, map(propertiesJson))

  override fun trackPurchase(productId: String, price: Double, currency: String, quantity: Double, propertiesJson: String) =
    Herald.trackPurchase(productId, price, currency, quantity.toInt(), map(propertiesJson))

  override fun setAttributes(attributesJson: String) = Herald.setAttributes(map(attributesJson))
  override fun setEmail(email: String?) = Herald.setEmail(email)
  override fun setPhone(phone: String?) = Herald.setPhone(phone)

  override fun setSubscription(channel: String, state: String) {
    val c = enumOrNull<SubscriptionChannel>(channel)
    val s = enumOrNull<SubscriptionState>(state)
    if (c == null || s == null) return warn("setSubscription: unknown channel or state; ignored")
    Herald.setSubscription(c, s)
  }

  override fun requestPushAuthorization(promise: Promise) {
    val activity = reactApplicationContext.currentActivity ?: return promise.resolve(false)
    val prompts = Build.VERSION.SDK_INT >= 33 &&
      ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
    UiThreadUtil.runOnUiThread {
      Herald.requestPushAuthorization(activity)
      // The prompt pauses the activity; the answer is known when it resumes (onHostResume).
      if (prompts) {
        pushPromise?.resolve(notificationsEnabled()) // an earlier call still waiting: settle it
        pushPromise = promise
      } else {
        promise.resolve(notificationsEnabled())
      }
    }
  }

  override fun setPushToken(token: String) = Herald.setPushToken(token)

  override fun flush() = Herald.flush()
  override fun setEnabled(enabled: Boolean) = Herald.setEnabled(enabled)
  override fun isEnabled(): Boolean = Herald.isEnabled(reactApplicationContext)
  override fun wipeData() = Herald.wipeData()

  override fun refreshContentCards() = Herald.refreshContentCards()
  override fun getContentCards(promise: Promise) = promise.resolve(cardsJson(Herald.contentCards.value))
  override fun logContentCardImpression(cardId: String) = card(cardId)?.let(Herald::logImpression) ?: Unit
  override fun logContentCardClick(cardId: String) = card(cardId)?.let(Herald::logClick) ?: Unit
  override fun logContentCardDismissal(cardId: String) = card(cardId)?.let(Herald::logDismissal) ?: Unit

  override fun getBanner(placement: String, promise: Promise) =
    promise.resolve(Herald.banner(placement)?.let { bannerJson(it).toString() } ?: "null")
  override fun logBannerImpression(bannerId: String) = banner(bannerId)?.let(Herald::logImpression) ?: Unit
  override fun logBannerClick(bannerId: String) = banner(bannerId)?.let(Herald::logClick) ?: Unit

  override fun setInAppMessageHandlerEnabled(enabled: Boolean) {
    UiThreadUtil.runOnUiThread {
      decisions.reset()
      Herald.inAppMessageDelegate = if (enabled) delegate else null
    }
  }

  override fun setInAppMessageDisplayChoice(messageId: String, choice: String) {
    UiThreadUtil.runOnUiThread {
      if (decisions.answer(messageId, decision(choice))) Herald.showNext()
    }
  }

  override fun showNext() = Herald.showNext()

  override fun registerAnchor(anchorId: String, x: Double, y: Double, width: Double, height: Double) {
    UiThreadUtil.runOnUiThread {
      val activity = reactApplicationContext.currentActivity ?: return@runOnUiThread
      // measureInWindow is relative to the content view unless the app is edge to edge, where both start at the window's top left.
      val content = activity.findViewById<View>(android.R.id.content)
      AnchorProxies.set(activity, content, anchorId, pixels(x, y, width, height, activity.resources.displayMetrics.density))
    }
  }

  override fun unregisterAnchor(anchorId: String) {
    UiThreadUtil.runOnUiThread { AnchorProxies.remove(anchorId) }
  }

  override fun onHostResume() {
    pushPromise?.resolve(notificationsEnabled())
    pushPromise = null
  }

  override fun onHostPause() = Unit
  override fun onHostDestroy() = AnchorProxies.clear() // don't hold the destroyed activity's views

  private fun notificationsEnabled() = NotificationManagerCompat.from(reactApplicationContext).areNotificationsEnabled()

  // A card the SDK no longer has is ignored, as the native SDK does.
  private fun card(id: String): ContentCard? = Herald.contentCards.value.firstOrNull { it.id == id }
  private fun banner(id: String): Banner? = Herald.banners.value.firstOrNull { it.id == id }

  companion object {
    const val NAME = NativeHeraldReactNativeSpec.NAME

    private fun warn(message: String) {
      Log.w("Herald", message)
    }

    private inline fun <reified E : Enum<E>> enumOrNull(value: String): E? =
      enumValues<E>().firstOrNull { it.name == value.uppercase() }

    /** null is "later" (asked again on the next offer); anything but later or discard shows it, as a throwing delegate does. */
    internal fun decision(choice: String): InAppDisplayDecision? = when (choice) {
      "later" -> null
      "discard" -> InAppDisplayDecision.DISCARD
      else -> InAppDisplayDecision.DISPLAY
    }

    /** A window rect in dp as pixels: left, top, width, height. */
    internal fun pixels(x: Double, y: Double, width: Double, height: Double, density: Float): IntArray =
      doubleArrayOf(x, y, width, height).map { (it * density).roundToInt() }.toIntArray()

    internal fun options(o: JSONObject): HeraldOptions {
      val defaults = HeraldOptions()
      // JS passes seconds (the iOS units); Android takes minutes and days, rounded up.
      fun minutes(key: String): Long? = if (o.has(key)) (o.getDouble(key) / 60).let { Math.ceil(it).toLong() } else null
      return HeraldOptions(
        deviceDataCollection = o.optString("deviceDataCollection").takeIf { it.isNotEmpty() }?.let { value ->
          enumOrNull<DeviceDataCollection>(value) ?: null.also { warn("configure: unknown deviceDataCollection; ignored") }
        } ?: defaults.deviceDataCollection,
        flushIntervalSeconds = o.optLong("flushInterval", defaults.flushIntervalSeconds),
        flushAt = o.optInt("flushAt", defaults.flushAt),
        inAppMinimumIntervalSeconds = o.optLong("inAppMinimumInterval", defaults.inAppMinimumIntervalSeconds),
        logLevel = when (o.optString("logLevel")) {
          "none" -> LogLevel.NONE
          "error" -> LogLevel.ERROR
          "info" -> LogLevel.INFO
          "debug" -> LogLevel.DEBUG
          "warning" -> LogLevel.WARN
          else -> defaults.logLevel
        },
        trackExternalPushes = o.optBoolean("trackExternalPushes", defaults.trackExternalPushes),
        foregroundSessionTimeoutMinutes = minutes("foregroundSessionTimeout"),
        backgroundSessionTimeoutMinutes = minutes("backgroundSessionTimeout"),
        trackLifecycleEvents = o.optBoolean("trackLifecycleEvents", defaults.trackLifecycleEvents),
        trackDeepLinks = o.optBoolean("trackDeepLinks", defaults.trackDeepLinks),
        trackDeepLinkQuery = o.optBoolean("trackDeepLinkQuery", defaults.trackDeepLinkQuery),
        maxQueuedEventAgeDays = if (o.has("maxQueuedEventAge")) {
          Math.ceil(o.getDouble("maxQueuedEventAge") / 86_400).toLong()
        } else defaults.maxQueuedEventAgeDays,
      )
    }

    /** Anything but an object (`identify(id, null)` arrives as "null") is empty, as on iOS: throwing would crash the app. */
    internal fun parse(json: String): JSONObject = try {
      JSONObject(json)
    } catch (e: JSONException) {
      warn("Expected an object from JavaScript; ignored")
      JSONObject()
    }

    internal fun map(json: String): Map<String, Any?> = unwrap(parse(json)) as Map<String, Any?>

    private fun unwrap(value: Any?): Any? = when (value) {
      JSONObject.NULL -> null
      is JSONObject -> value.keys().asSequence().associateWith { unwrap(value.get(it)) }
      is JSONArray -> (0 until value.length()).map { unwrap(value.get(it)) }
      else -> value
    }

    internal fun cardsJson(cards: List<ContentCard>): String = JSONArray(cards.map(::cardJson)).toString()

    internal fun bannerJson(banner: Banner): JSONObject = JSONObject()
      .put("id", banner.id)
      .put("placement", banner.placement)
      .put("title", banner.title ?: JSONObject.NULL)
      .put("body", banner.body ?: JSONObject.NULL)
      .put("imageUrl", banner.imageUrl ?: JSONObject.NULL)
      .put("cta", banner.cta ?: JSONObject.NULL)
      .put("url", banner.url ?: JSONObject.NULL)
      .put("expiresAt", banner.expiresAt ?: JSONObject.NULL)
      .put("decisionId", banner.decisionId ?: JSONObject.NULL)

    private fun cardJson(card: ContentCard) = JSONObject()
      .put("id", card.id)
      .put("type", card.type.name.lowercase())
      .put("title", card.title ?: JSONObject.NULL)
      .put("body", card.body ?: JSONObject.NULL)
      .put("imageUrl", card.imageUrl ?: JSONObject.NULL)
      .put("cta", card.cta ?: JSONObject.NULL)
      .put("url", card.url ?: JSONObject.NULL)
      .put("extras", JSONObject(card.extras))
      .put("pinned", card.pinned)
      .put("dismissible", card.dismissible)
      .put("categories", JSONArray(card.categories))
      .put("createdAt", card.createdAt)
      .put("expiresAt", card.expiresAt ?: JSONObject.NULL)
      .put("viewed", card.viewed)
      .put("clicked", card.clicked)
      .put("dismissed", card.dismissed)
      .put("decisionId", card.decisionId ?: JSONObject.NULL)
      .put("videoUrl", card.videoUrl ?: JSONObject.NULL)
      .put("videoPosterUrl", card.videoPosterUrl ?: JSONObject.NULL)
      .put("videoAutoplay", card.videoAutoplay)
      .put(
        "credit",
        card.credit?.let {
          JSONObject().put("name", it.name).put("profileUrl", it.profileUrl ?: JSONObject.NULL)
            .put("sourceUrl", it.sourceUrl ?: JSONObject.NULL)
        } ?: JSONObject.NULL,
      )

    internal fun messageJson(message: InAppMessage): JSONObject = JSONObject()
      .put("id", message.id)
      .put("type", message.type.name.lowercase())
      .put("priority", message.priority)
      .put("expiresAt", message.expiresAt ?: JSONObject.NULL)
      .put("decisionId", message.decisionId ?: JSONObject.NULL)
      .put(
        "content",
        JSONObject()
          .put("header", message.content.header ?: JSONObject.NULL)
          .put("body", message.content.body ?: JSONObject.NULL)
          .put("imageUrl", message.content.imageUrl ?: JSONObject.NULL)
          .put("videoUrl", message.content.videoUrl ?: JSONObject.NULL)
          .put("html", message.content.html ?: JSONObject.NULL)
          .put(
            "buttons",
            JSONArray(
              message.content.buttons.map {
                JSONObject().put("id", it.id).put("text", it.text)
                  .put("action", it.action.type.name.lowercase())
                  .put("url", it.action.value ?: JSONObject.NULL)
              },
            ),
          ),
      )
  }
}

/**
 * Invisible stand-ins for anchors that React Native draws: laid over the window at the JS view's rect, they never take
 * touches or TalkBack focus, and herald-ui's tooltip points at them through the native `registerAnchor`. Removing one
 * takes the anchor off screen. Main thread only.
 */
internal object AnchorProxies {
  private val views = mutableMapOf<String, View>()

  /** [bounds] in pixels from [origin]'s top left: left, top, width, height. */
  fun set(activity: Activity, origin: View, id: String, bounds: IntArray) {
    val decor = activity.window.decorView as ViewGroup
    val at = IntArray(2).also(origin::getLocationInWindow)
    val params = params(bounds, at[0], at[1])
    val view = views[id]?.takeIf { it.parent === decor }
    if (view != null) {
      view.layoutParams = params
    } else {
      remove(id) // left on another activity's window
      val proxy = View(activity).apply { importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO }
      decor.addView(proxy, params)
      views[id] = proxy
    }
    // Every update: a tooltip that waited while the anchor was off screen is offered again.
    Herald.registerAnchor(id, views.getValue(id))
  }

  fun remove(id: String) {
    views.remove(id)?.let { (it.parent as? ViewGroup)?.removeView(it) }
  }

  fun clear() = views.keys.toList().forEach(::remove)

  /** On the decor view at the window's top left. LEFT, not START: START would put it at the right edge in a right-to-left layout. */
  fun params(bounds: IntArray, originX: Int, originY: Int) = FrameLayout.LayoutParams(bounds[2], bounds[3]).apply {
    gravity = Gravity.TOP or Gravity.LEFT
    leftMargin = originX + bounds[0]
    topMargin = originY + bounds[1]
  }
}
