export type HeraldValue =
  | string
  | number
  | boolean
  | null
  | HeraldValue[]
  | { [key: string]: HeraldValue };

export type Properties = { [key: string]: HeraldValue };

/** Times are in seconds, as in iOS `HeraldConfiguration`. Android converts them to its units. */
export type HeraldOptions = {
  deviceDataCollection?: 'standard' | 'minimal';
  flushInterval?: number;
  flushAt?: number;
  foregroundSessionTimeout?: number;
  backgroundSessionTimeout?: number;
  inAppMinimumInterval?: number;
  maxQueuedEventAge?: number;
  logLevel?: 'none' | 'error' | 'warning' | 'info' | 'debug';
  trackLifecycleEvents?: boolean;
  trackDeepLinks?: boolean;
  trackDeepLinkQuery?: boolean;
  trackExternalPushes?: boolean;
  /** iOS only: sends MetricKit crash and hang reports. */
  crashReports?: boolean;
};

export type SubscriptionChannel = 'push' | 'email' | 'sms';
export type SubscriptionState = 'subscribed' | 'unsubscribed' | 'opted_in';

export type MediaCredit = { name: string; profileUrl: string | null; sourceUrl: string | null };

/** A content card. Timestamps are epoch milliseconds. */
export type ContentCard = {
  id: string;
  type: 'classic' | 'captioned_image' | 'image_only';
  title: string | null;
  body: string | null;
  imageUrl: string | null;
  cta: string | null;
  url: string | null;
  extras: Properties;
  pinned: boolean;
  dismissible: boolean;
  categories: string[];
  createdAt: number;
  expiresAt: number | null;
  viewed: boolean;
  clicked: boolean;
  dismissed: boolean;
  decisionId: string | null;
  videoUrl: string | null;
  videoPosterUrl: string | null;
  videoAutoplay: boolean;
  credit: MediaCredit | null;
};

/** The banner Herald picked for this person in one placement. Timestamps are epoch milliseconds. */
export type Banner = {
  id: string;
  placement: string;
  title: string | null;
  body: string | null;
  imageUrl: string | null;
  cta: string | null;
  url: string | null;
  expiresAt: number | null;
  decisionId: string | null;
};

export type InAppMessageButton = {
  id: string;
  text: string;
  action: 'close' | 'deeplink' | 'url';
  url: string | null;
};

/** The message the native presenter is about to show. `expiresAt` is epoch milliseconds. */
export type InAppMessage = {
  id: string;
  type: 'slideup' | 'modal' | 'full' | 'html' | 'survey' | 'screens' | 'tooltip';
  priority: number;
  expiresAt: number | null;
  decisionId: string | null;
  content: {
    header: string | null;
    body: string | null;
    imageUrl: string | null;
    videoUrl: string | null;
    html: string | null;
    buttons: InAppMessageButton[];
  };
};

export type InAppMessageDisplayChoice = 'display' | 'later' | 'discard';

export type InAppMessageHandler = (
  message: InAppMessage
) => InAppMessageDisplayChoice | Promise<InAppMessageDisplayChoice>;
