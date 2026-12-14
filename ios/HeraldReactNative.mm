#import "HeraldReactNative.h"

#if __has_include(<HeraldReactNative/HeraldReactNative-Swift.h>)
#import <HeraldReactNative/HeraldReactNative-Swift.h>
#else
#import "HeraldReactNative-Swift.h"
#endif

@implementation HeraldReactNative {
  HeraldRNImpl *_impl;
}

- (instancetype)init
{
  if (self = [super init]) {
    __weak HeraldReactNative *weakSelf = self;
    _impl = [[HeraldRNImpl alloc]
        initWithEmitCards:^(NSString *json) {
          [weakSelf emitOnContentCardsChanged:json];
        }
        emitInAppMessage:^(NSString *json) {
          [weakSelf emitOnInAppMessage:json];
        }];
  }
  return self;
}

- (void)configure:(NSString *)appKey endpoint:(NSString *)endpoint optionsJson:(NSString *)optionsJson
{
  [_impl configure:appKey endpoint:endpoint optionsJson:optionsJson];
}

- (void)identify:(NSString *)userId traitsJson:(NSString *)traitsJson
{
  [_impl identify:userId traitsJson:traitsJson];
}

- (void)setUserToken:(NSString *_Nullable)token
{
  [_impl setUserToken:token];
}

- (void)reset
{
  [_impl reset];
}

- (NSString *_Nullable)getHeraldId
{
  return [_impl heraldId];
}

- (NSString *_Nullable)getExperience:(NSString *)key
{
  return [_impl experience:key];
}

- (void)track:(NSString *)event propertiesJson:(NSString *)propertiesJson schemaVersion:(NSString *_Nullable)schemaVersion
{
  [_impl track:event propertiesJson:propertiesJson schemaVersion:schemaVersion];
}

- (void)screen:(NSString *)name propertiesJson:(NSString *)propertiesJson
{
  [_impl screen:name propertiesJson:propertiesJson];
}

- (void)trackPurchase:(NSString *)productId
                price:(double)price
             currency:(NSString *)currency
             quantity:(double)quantity
       propertiesJson:(NSString *)propertiesJson
{
  [_impl trackPurchase:productId price:price currency:currency quantity:quantity propertiesJson:propertiesJson];
}

- (void)setAttributes:(NSString *)attributesJson
{
  [_impl setAttributes:attributesJson];
}

- (void)setEmail:(NSString *_Nullable)email
{
  [_impl setEmail:email];
}

- (void)setPhone:(NSString *_Nullable)phone
{
  [_impl setPhone:phone];
}

- (void)setSubscription:(NSString *)channel state:(NSString *)state
{
  [_impl setSubscription:channel state:state];
}

- (void)requestPushAuthorization:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_impl requestPushAuthorization:^(BOOL granted) {
    resolve(@(granted));
  }];
}

- (void)setPushToken:(NSString *)token
{
  [_impl setPushToken:token];
}

- (void)flush
{
  [_impl flush];
}

- (void)setEnabled:(BOOL)enabled
{
  [_impl setEnabled:enabled];
}

- (NSNumber *)isEnabled
{
  return @([_impl isEnabled]);
}

- (void)wipeData
{
  [_impl wipeData];
}

- (void)refreshContentCards
{
  [_impl refreshContentCards];
}

- (void)getContentCards:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_impl contentCards:^(NSString *json) {
    resolve(json);
  }];
}

- (void)logContentCardImpression:(NSString *)cardId
{
  [_impl logContentCardImpression:cardId];
}

- (void)logContentCardClick:(NSString *)cardId
{
  [_impl logContentCardClick:cardId];
}

- (void)logContentCardDismissal:(NSString *)cardId
{
  [_impl logContentCardDismissal:cardId];
}

- (void)getBanner:(NSString *)placement resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_impl banner:placement completion:^(NSString *json) {
    resolve(json);
  }];
}

- (void)logBannerImpression:(NSString *)bannerId
{
  [_impl logBannerImpression:bannerId];
}

- (void)logBannerClick:(NSString *)bannerId
{
  [_impl logBannerClick:bannerId];
}

- (void)setInAppMessageHandlerEnabled:(BOOL)enabled
{
  [_impl setInAppMessageHandlerEnabled:enabled];
}

- (void)setInAppMessageDisplayChoice:(NSString *)messageId choice:(NSString *)choice
{
  [_impl setInAppMessageDisplayChoice:messageId choice:choice];
}

- (void)showNext
{
  [_impl showNext];
}

- (void)registerAnchor:(NSString *)anchorId x:(double)x y:(double)y width:(double)width height:(double)height
{
  [_impl registerAnchor:anchorId x:x y:y width:width height:height];
}

- (void)unregisterAnchor:(NSString *)anchorId
{
  [_impl unregisterAnchor:anchorId];
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeHeraldReactNativeSpecJSI>(params);
}

+ (NSString *)moduleName
{
  return @"HeraldReactNative";
}

@end
