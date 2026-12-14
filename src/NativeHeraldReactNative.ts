import {
  TurboModuleRegistry,
  type CodegenTypes,
  type TurboModule,
} from 'react-native';

// Objects (properties, traits, options, cards, messages) cross the bridge as JSON strings:
// both native SDKs already parse JSON, and it keeps nested values exact.
export interface Spec extends TurboModule {
  configure(appKey: string, endpoint: string, optionsJson: string): void;

  identify(userId: string, traitsJson: string): void;
  setUserToken(token: string | null): void;
  reset(): void;
  getHeraldId(): string | null;
  /** The experience's value as JSON, or null. */
  getExperience(key: string): string | null;

  track(event: string, propertiesJson: string, schemaVersion: string | null): void;
  screen(name: string, propertiesJson: string): void;
  trackPurchase(
    productId: string,
    price: number,
    currency: string,
    quantity: number,
    propertiesJson: string
  ): void;
  setAttributes(attributesJson: string): void;
  setEmail(email: string | null): void;
  setPhone(phone: string | null): void;
  setSubscription(channel: string, state: string): void;

  requestPushAuthorization(): Promise<boolean>;
  setPushToken(token: string): void;

  flush(): void;
  setEnabled(enabled: boolean): void;
  isEnabled(): boolean;
  wipeData(): void;

  refreshContentCards(): void;
  getContentCards(): Promise<string>;
  logContentCardImpression(cardId: string): void;
  logContentCardClick(cardId: string): void;
  logContentCardDismissal(cardId: string): void;

  getBanner(placement: string): Promise<string>;
  logBannerImpression(bannerId: string): void;
  logBannerClick(bannerId: string): void;

  setInAppMessageHandlerEnabled(enabled: boolean): void;
  setInAppMessageDisplayChoice(messageId: string, choice: string): void;
  showNext(): void;
  /** The anchor's rect in window points (iOS) or dp (Android). */
  registerAnchor(anchorId: string, x: number, y: number, width: number, height: number): void;
  unregisterAnchor(anchorId: string): void;

  readonly onContentCardsChanged: CodegenTypes.EventEmitter<string>;
  readonly onInAppMessage: CodegenTypes.EventEmitter<string>;
}

export default TurboModuleRegistry.getEnforcing<Spec>('HeraldReactNative');
