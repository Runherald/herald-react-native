import Native from './NativeHeraldReactNative';
import type {
  Banner,
  ContentCard,
  HeraldOptions,
  HeraldValue,
  InAppMessage,
  InAppMessageDisplayChoice,
  InAppMessageHandler,
  Properties,
  SubscriptionChannel,
  SubscriptionState,
} from './types';

export type * from './types';
export { HeraldAnchor } from './HeraldAnchor';

type Subscription = { remove(): void };

let inAppHandler: InAppMessageHandler | null = null;
let inAppSubscription: Subscription | null = null;

const CHOICES: readonly unknown[] = ['display', 'later', 'discard'];
const MAX_QUANTITY = 1_000_000;
let warnedQuantity = false;

async function answer(message: InAppMessage, handler: InAppMessageHandler) {
  let choice: InAppMessageDisplayChoice = 'display';
  try {
    const result: unknown = await handler(message);
    // Same as the native SDKs: a delegate that throws (or answers nonsense) lets the message show.
    if (CHOICES.includes(result)) choice = result as InAppMessageDisplayChoice;
  } catch {}
  Native.setInAppMessageDisplayChoice(message.id, choice);
}

/**
 * The Herald SDK for React Native: a thin wrapper over the native iOS (herald-ios) and Android
 * (herald-android) SDKs. Every call goes to the native SDK, which validates, queues and sends.
 */
export const Herald = {
  /** Starts the native SDK and installs its default in-app message UI. Later calls are ignored. */
  configure(appKey: string, endpoint: string, options: HeraldOptions = {}): void {
    Native.configure(appKey, endpoint, JSON.stringify(options));
  },

  identify(userId: string, traits: Properties = {}): void {
    Native.identify(userId, JSON.stringify(traits));
  },
  setUserToken(token: string | null): void {
    Native.setUserToken(token);
  },
  reset(): void {
    Native.reset();
  },
  /** The identified person's User ID (`XXXX-XXXX`), or null. */
  get heraldId(): string | null {
    return Native.getHeraldId();
  },
  /**
   * The person's value for an experience (for example "onboarding_flow") from the last sync, or null: before
   * the first sync, for an unknown key. Keep your own default then. Reading a
   * value reports `experience_viewed` once per session.
   */
  experience(key: string): Record<string, unknown> | null {
    const json = Native.getExperience(key);
    return json == null ? null : (JSON.parse(json) as Record<string, unknown>);
  },

  track(event: string, properties: Properties = {}, schemaVersion: string | null = null): void {
    Native.track(event, JSON.stringify(properties), schemaVersion);
  },
  screen(name: string, properties: Properties = {}): void {
    Native.screen(name, JSON.stringify(properties));
  },
  trackPurchase(
    productId: string,
    price: number,
    currency: string,
    quantity = 1,
    properties: Properties = {}
  ): void {
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      if (!warnedQuantity) console.warn(`Herald.trackPurchase: quantity must be a whole number from 1 to ${MAX_QUANTITY}; skipped`);
      warnedQuantity = true;
      return;
    }
    Native.trackPurchase(productId, price, currency, quantity, JSON.stringify(properties));
  },
  setAttribute(key: string, value: HeraldValue): void {
    Native.setAttributes(JSON.stringify({ [key]: value }));
  },
  setAttributes(attributes: Properties): void {
    Native.setAttributes(JSON.stringify(attributes));
  },
  setEmail(email: string | null): void {
    Native.setEmail(email);
  },
  setPhone(phone: string | null): void {
    Native.setPhone(phone);
  },
  setSubscription(channel: SubscriptionChannel, state: SubscriptionState): void {
    Native.setSubscription(channel, state);
  },

  /** Asks for notification permission and registers for push. Resolves with whether it was granted. */
  requestPushAuthorization(): Promise<boolean> {
    return Native.requestPushAuthorization();
  },
  /** The APNs device token as hex (iOS) or the FCM registration token (Android). */
  setPushToken(token: string): void {
    Native.setPushToken(token);
  },

  flush(): void {
    Native.flush();
  },
  setEnabled(enabled: boolean): void {
    Native.setEnabled(enabled);
  },
  get isEnabled(): boolean {
    return Native.isEnabled();
  },
  wipeData(): void {
    Native.wipeData();
  },

  /** Fetches content cards and in-app messages now. */
  refreshContentCards(): void {
    Native.refreshContentCards();
  },
  /** The current user's cards: unexpired and not dismissed, in server order. */
  async getContentCards(): Promise<ContentCard[]> {
    return JSON.parse(await Native.getContentCards()) as ContentCard[];
  },
  /** Calls `listener` with the full card list every time it changes. */
  addContentCardsListener(listener: (cards: ContentCard[]) => void): Subscription {
    return Native.onContentCardsChanged((json) => listener(JSON.parse(json) as ContentCard[]));
  },
  logImpression(card: ContentCard): void {
    Native.logContentCardImpression(card.id);
  },
  logClick(card: ContentCard): void {
    Native.logContentCardClick(card.id);
  },
  logDismissal(card: ContentCard): void {
    Native.logContentCardDismissal(card.id);
  },

  /**
   * The banner for `placement` (such as `"home_top"`), or null when there is none for this person. Draw it
   * yourself; report what happened with `logBannerImpression` (once per showing) and `logBannerClick`.
   */
  async getBanner(placement: string): Promise<Banner | null> {
    return JSON.parse(await Native.getBanner(placement)) as Banner | null;
  },
  logBannerImpression(banner: Banner): void {
    Native.logBannerImpression(banner.id);
  },
  logBannerClick(banner: Banner): void {
    Native.logBannerClick(banner.id);
  },

  /**
   * Decides whether each in-app message shows now (`display`), stays pending (`later`) or is
   * dropped for this occurrence (`discard`). The native presenter draws it. Pass null to show
   * every message as soon as it is eligible (the default).
   */
  setInAppMessageHandler(handler: InAppMessageHandler | null): void {
    inAppHandler = handler;
    // Native only on an on/off change: enabling resets its pending answers, which a handler swap must keep.
    if (handler && !inAppSubscription) {
      inAppSubscription = Native.onInAppMessage((json) => {
        if (inAppHandler) void answer(JSON.parse(json) as InAppMessage, inAppHandler);
      });
      Native.setInAppMessageHandlerEnabled(true);
    } else if (!handler && inAppSubscription) {
      inAppSubscription.remove();
      inAppSubscription = null;
      Native.setInAppMessageHandlerEnabled(false);
    }
  },
  /** Offers the highest-priority pending message now; the handler is asked again. */
  showNext(): void {
    Native.showNext();
  },
};

export default Herald;
