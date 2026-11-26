package herald.reactnative.example

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.herald.sdk.Herald
import com.herald.sdk.HeraldOptions
import com.herald.sdk.LogLevel
import com.herald.ui.HeraldInAppPresenter

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    // On Android, configure natively: the SDK must see the first activity start and push taps
    // (App.tsx configures on iOS only). Replace with your app key and Herald base URL.
    Herald.configure(this, "YOUR_APP_KEY", "https://YOUR_HERALD_HOST", HeraldOptions(logLevel = LogLevel.DEBUG))
    HeraldInAppPresenter.install()
    loadReactNative(this)
  }
}
