import { beforeEach, describe, expect, it, jest } from '@jest/globals';

type Listener = (json: string) => void;
const mockListeners: { cards: Listener[]; inApp: Listener[] } = { cards: [], inApp: [] };
const mockRemoveInApp = jest.fn();

jest.mock('../NativeHeraldReactNative', () => ({
  __esModule: true,
  default: {
    configure: jest.fn(),
    identify: jest.fn(),
    setUserToken: jest.fn(),
    reset: jest.fn(),
    getHeraldId: jest.fn(() => '7K3M-9QXA'),
    getExperience: jest.fn((key: string) => (key === 'onboarding_flow' ? '{"steps":1}' : null)),
    track: jest.fn(),
    screen: jest.fn(),
    trackPurchase: jest.fn(),
    setAttributes: jest.fn(),
    setEmail: jest.fn(),
    setPhone: jest.fn(),
    setSubscription: jest.fn(),
    requestPushAuthorization: jest.fn(() => Promise.resolve(true)),
    setPushToken: jest.fn(),
    flush: jest.fn(),
    setEnabled: jest.fn(),
    isEnabled: jest.fn(() => false),
    wipeData: jest.fn(),
    refreshContentCards: jest.fn(),
    getContentCards: jest.fn(() => Promise.resolve('[{"id":"c1","type":"classic"}]')),
    logContentCardImpression: jest.fn(),
    logContentCardClick: jest.fn(),
    logContentCardDismissal: jest.fn(),
    getBanner: jest.fn((placement: string) =>
      Promise.resolve(placement === 'home_top' ? '{"id":"b1","placement":"home_top"}' : 'null')
    ),
    logBannerImpression: jest.fn(),
    logBannerClick: jest.fn(),
    setInAppMessageHandlerEnabled: jest.fn(),
    setInAppMessageDisplayChoice: jest.fn(),
    showNext: jest.fn(),
    registerAnchor: jest.fn(),
    unregisterAnchor: jest.fn(),
    onContentCardsChanged: jest.fn((l: Listener) => {
      mockListeners.cards.push(l);
      return { remove: jest.fn() };
    }),
    onInAppMessage: jest.fn((l: Listener) => {
      mockListeners.inApp.push(l);
      return { remove: mockRemoveInApp };
    }),
  },
}));

import Native from '../NativeHeraldReactNative';
import { Herald, HeraldAnchor, type ContentCard, type InAppMessage, type InAppMessageHandler } from '../index';

const native = Native as unknown as Record<string, jest.Mock>;
const flushPromises = () => new Promise((resolve) => setImmediate(resolve));
const message = { id: 'm1', type: 'modal' } as InAppMessage;

beforeEach(() => {
  jest.clearAllMocks();
  mockListeners.cards = [];
  mockListeners.inApp = [];
  Herald.setInAppMessageHandler(null);
  jest.clearAllMocks();
});

describe('Herald', () => {
  it('passes configure options as JSON', () => {
    Herald.configure('pk_test', 'https://herald.example.com', { logLevel: 'debug', flushAt: 5 });
    expect(native.configure).toHaveBeenCalledWith(
      'pk_test',
      'https://herald.example.com',
      '{"logLevel":"debug","flushAt":5}'
    );
    Herald.configure('pk_test', 'https://herald.example.com');
    expect(native.configure).toHaveBeenLastCalledWith('pk_test', 'https://herald.example.com', '{}');
  });

  it('serializes properties and fills defaults', () => {
    Herald.identify('u1', { plan: 'pro', tags: ['a'], nested: { n: 1 } });
    expect(native.identify).toHaveBeenCalledWith('u1', '{"plan":"pro","tags":["a"],"nested":{"n":1}}');
    Herald.identify('u2');
    expect(native.identify).toHaveBeenLastCalledWith('u2', '{}');

    Herald.track('signup');
    expect(native.track).toHaveBeenCalledWith('signup', '{}', null);
    Herald.track('signup', { step: 2 }, '1-0-0');
    expect(native.track).toHaveBeenLastCalledWith('signup', '{"step":2}', '1-0-0');

    Herald.screen('Home');
    expect(native.screen).toHaveBeenCalledWith('Home', '{}');

    Herald.trackPurchase('sku', 4.99, 'USD');
    expect(native.trackPurchase).toHaveBeenCalledWith('sku', 4.99, 'USD', 1, '{}');
  });

  it('skips a purchase whose quantity is not a whole number from 1 to 1,000,000, warning once', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    for (const q of [Number.NaN, Infinity, 0, -1, 1.5, 1_000_001]) Herald.trackPurchase('sku', 1, 'USD', q);
    expect(native.trackPurchase).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
    Herald.trackPurchase('sku', 1, 'USD', 1_000_000);
    expect(native.trackPurchase).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('sends one attribute as a one-key map', () => {
    Herald.setAttribute('plan', null);
    expect(native.setAttributes).toHaveBeenCalledWith('{"plan":null}');
    Herald.setAttributes({ a: 1, b: true });
    expect(native.setAttributes).toHaveBeenLastCalledWith('{"a":1,"b":true}');
  });

  it('forwards simple calls unchanged', async () => {
    Herald.setUserToken(null);
    Herald.reset();
    Herald.setEmail('a@example.com');
    Herald.setPhone(null);
    Herald.setSubscription('push', 'opted_in');
    Herald.setPushToken('abcd');
    Herald.flush();
    Herald.setEnabled(false);
    Herald.wipeData();
    Herald.refreshContentCards();
    Herald.showNext();
    expect(native.setUserToken).toHaveBeenCalledWith(null);
    expect(native.reset).toHaveBeenCalled();
    expect(native.setEmail).toHaveBeenCalledWith('a@example.com');
    expect(native.setPhone).toHaveBeenCalledWith(null);
    expect(native.setSubscription).toHaveBeenCalledWith('push', 'opted_in');
    expect(native.setPushToken).toHaveBeenCalledWith('abcd');
    expect(native.flush).toHaveBeenCalled();
    expect(native.setEnabled).toHaveBeenCalledWith(false);
    expect(native.wipeData).toHaveBeenCalled();
    expect(native.refreshContentCards).toHaveBeenCalled();
    expect(native.showNext).toHaveBeenCalled();
    expect(Herald.heraldId).toBe('7K3M-9QXA');
    expect(Herald.experience('onboarding_flow')).toEqual({ steps: 1 });
    expect(Herald.experience('unknown')).toBeNull();
    expect(Herald.isEnabled).toBe(false);
    await expect(Herald.requestPushAuthorization()).resolves.toBe(true);
  });

  it('parses content cards and logs by card id', async () => {
    const cards = await Herald.getContentCards();
    expect(cards).toEqual([{ id: 'c1', type: 'classic' }]);

    const seen: ContentCard[][] = [];
    Herald.addContentCardsListener((c) => seen.push(c));
    mockListeners.cards[0]!('[{"id":"c2","type":"image_only"}]');
    expect(seen).toEqual([[{ id: 'c2', type: 'image_only' }]]);

    const card = cards[0]!;
    Herald.logImpression(card);
    Herald.logClick(card);
    Herald.logDismissal(card);
    expect(native.logContentCardImpression).toHaveBeenCalledWith('c1');
    expect(native.logContentCardClick).toHaveBeenCalledWith('c1');
    expect(native.logContentCardDismissal).toHaveBeenCalledWith('c1');
  });
});

describe('banners', () => {
  it('returns the placement banner or null, and logs by banner id', async () => {
    const banner = await Herald.getBanner('home_top');
    expect(banner).toEqual({ id: 'b1', placement: 'home_top' });
    await expect(Herald.getBanner('feed_top')).resolves.toBeNull();
    Herald.logBannerImpression(banner!);
    Herald.logBannerClick(banner!);
    expect(native.logBannerImpression).toHaveBeenCalledWith('b1');
    expect(native.logBannerClick).toHaveBeenCalledWith('b1');
  });
});

describe('in-app message handler', () => {
  it('enables the native delegate and returns the handler choice', async () => {
    const handler = jest.fn(() => 'later' as const);
    Herald.setInAppMessageHandler(handler);
    expect(native.setInAppMessageHandlerEnabled).toHaveBeenCalledWith(true);

    mockListeners.inApp[0]!(JSON.stringify(message));
    await flushPromises();
    expect(handler).toHaveBeenCalledWith(message);
    expect(native.setInAppMessageDisplayChoice).toHaveBeenCalledWith('m1', 'later');
  });

  it('awaits an async handler', async () => {
    Herald.setInAppMessageHandler(async () => 'discard' as const);
    mockListeners.inApp[0]!(JSON.stringify(message));
    await flushPromises();
    expect(native.setInAppMessageDisplayChoice).toHaveBeenCalledWith('m1', 'discard');
  });

  it('shows the message when the handler throws', async () => {
    Herald.setInAppMessageHandler(() => {
      throw new Error('boom');
    });
    mockListeners.inApp[0]!(JSON.stringify(message));
    await flushPromises();
    expect(native.setInAppMessageDisplayChoice).toHaveBeenCalledWith('m1', 'display');
  });

  it('shows the message when the handler answers anything but the three choices', async () => {
    const answers: unknown[] = [undefined, true, 'show', 'DISPLAY ', null];
    for (const value of answers) {
      Herald.setInAppMessageHandler((() => value) as unknown as InAppMessageHandler);
      mockListeners.inApp[mockListeners.inApp.length - 1]!(JSON.stringify(message));
      await flushPromises();
      expect(native.setInAppMessageDisplayChoice).toHaveBeenLastCalledWith('m1', 'display');
    }
    expect(native.setInAppMessageDisplayChoice).toHaveBeenCalledTimes(answers.length);
  });

  it('subscribes once and unsubscribes on null', () => {
    Herald.setInAppMessageHandler(() => 'display');
    Herald.setInAppMessageHandler(() => 'later');
    expect(native.onInAppMessage).toHaveBeenCalledTimes(1);
    // Audit K2-07: a handler swap must not reset native's pending answers (enabling again would).
    expect(native.setInAppMessageHandlerEnabled).toHaveBeenCalledTimes(1);
    Herald.setInAppMessageHandler(null);
    expect(mockRemoveInApp).toHaveBeenCalledTimes(1);
    expect(native.setInAppMessageHandlerEnabled).toHaveBeenLastCalledWith(false);
  });
});

describe('HeraldAnchor', () => {
  // No renderer in this package: drive the lifecycle by hand, with a View whose window rect is known.
  function mount(id: string) {
    const anchor = new HeraldAnchor({ id });
    const ref = anchor.render().props.ref as (v: unknown) => void;
    ref({ measureInWindow: (cb: (...rect: number[]) => void) => cb(12, 340, 96, 44) });
    anchor.componentDidMount();
    return anchor;
  }

  it('registers the window rect on mount and layout, and unregisters on unmount', () => {
    const anchor = mount('log-workout');
    expect(native.registerAnchor).toHaveBeenCalledWith('log-workout', 12, 340, 96, 44);
    (anchor.render().props.onLayout as () => void)();
    expect(native.registerAnchor).toHaveBeenCalledTimes(2);
    anchor.componentWillUnmount();
    expect(native.unregisterAnchor).toHaveBeenCalledWith('log-workout');
  });

  it('moves the registration when the id changes', () => {
    const anchor = mount('a');
    (anchor as { props: { id: string } }).props = { id: 'b' };
    anchor.componentDidUpdate({ id: 'a' });
    expect(native.unregisterAnchor).toHaveBeenCalledWith('a');
    expect(native.registerAnchor).toHaveBeenLastCalledWith('b', 12, 340, 96, 44);
  });

  it('drops a measurement that arrives after unmount', () => {
    const anchor = new HeraldAnchor({ id: 'late' });
    const ref = anchor.render().props.ref as (v: unknown) => void;
    let answer: (...rect: number[]) => void = () => {};
    ref({ measureInWindow: (cb: (...rect: number[]) => void) => (answer = cb) });
    anchor.componentDidMount();
    anchor.componentWillUnmount();
    ref(null);
    answer(1, 2, 3, 4);
    expect(native.registerAnchor).not.toHaveBeenCalled();
  });
});
