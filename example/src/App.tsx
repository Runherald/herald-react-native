import { useEffect, useState } from 'react';
import { Button, FlatList, Platform, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { Herald, type ContentCard } from '@runherald/react-native';

// Replace with your connection's app key and Herald base URL (Mobile SDK card in the console).
// Android configures natively in MainApplication.kt, so the SDK sees the first activity and push taps.
if (Platform.OS === 'ios') {
  Herald.configure('YOUR_APP_KEY', 'https://YOUR_HERALD_HOST', { logLevel: 'debug' });
}

export default function App() {
  const [cards, setCards] = useState<ContentCard[]>([]);
  const [deferMessages, setDeferMessages] = useState(false);
  const [status, setStatus] = useState('');

  useEffect(() => {
    Herald.getContentCards().then(setCards);
    const subscription = Herald.addContentCardsListener(setCards);
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    // While on, the handler answers "later", so every in-app message stays pending ("Show next" asks it
    // again). Turn it off, then tap "Show next" to show the pending message.
    Herald.setInAppMessageHandler(deferMessages ? () => 'later' : null);
  }, [deferMessages]);

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Herald React Native sample</Text>
      <Text>{status || `User ID: ${Herald.heraldId ?? 'none'}`}</Text>
      <View style={styles.buttons}>
        <Button title="Identify" onPress={() => Herald.identify('sample-user', { plan: 'free' })} />
        <Button title="Track event" onPress={() => Herald.track('sample_button_tapped', { screen: 'home' })} />
        <Button
          title="Allow push"
          onPress={() => Herald.requestPushAuthorization().then((granted) => setStatus(`Push allowed: ${granted}`))}
        />
        <Button title="Refresh cards" onPress={() => Herald.refreshContentCards()} />
        <Button
          title={deferMessages ? 'Show messages at once' : 'Defer messages'}
          onPress={() => setDeferMessages(!deferMessages)}
        />
        <Button title="Show next" onPress={() => Herald.showNext()} />
        <Button title="Sign out" onPress={() => Herald.reset()} />
      </View>
      <FlatList
        data={cards}
        keyExtractor={(card) => card.id}
        ListEmptyComponent={<Text>No content cards</Text>}
        onViewableItemsChanged={({ viewableItems }) =>
          viewableItems.forEach(({ item }) => Herald.logImpression(item as ContentCard))
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.cardTitle} onPress={() => Herald.logClick(item)}>
              {item.title ?? item.id}
            </Text>
            {item.body ? <Text>{item.body}</Text> : null}
            {item.dismissible ? <Button title="Dismiss" onPress={() => Herald.logDismissal(item)} /> : null}
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  title: { fontSize: 20, fontWeight: '600', marginBottom: 8 },
  buttons: { marginVertical: 12, gap: 4 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 8, padding: 12, marginBottom: 8 },
  cardTitle: { fontWeight: '600' },
});
