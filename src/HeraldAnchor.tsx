import { Component, type ReactNode } from 'react';
import { View, type HostInstance } from 'react-native';
import Native from './NativeHeraldReactNative';

type Props = { id: string; children?: ReactNode };

/**
 * Marks its children as the anchor `id` that tooltip messages point at (for example `"log-workout"`). Registers on
 * mount and on every layout, unregisters on unmount. The native SDK lays an invisible stand-in over the window at the
 * children's rect; a scroll doesn't lay them out again, so the stand-in stays where it was. Register only on the
 * focused screen: unmount it, or don't render it, on screens that aren't visible (React Navigation keeps them mounted).
 * Use each id once on screen.
 */
export class HeraldAnchor extends Component<Props> {
  private view: HostInstance | null = null;

  private measure = () => {
    const { id } = this.props;
    this.view?.measureInWindow((x, y, width, height) => {
      // The answer is async: skip it once unmounted or re-registered under another id.
      if (this.view && id === this.props.id) Native.registerAnchor(id, x, y, width, height);
    });
  };

  override componentDidMount() {
    this.measure();
  }

  override componentDidUpdate(prev: Props) {
    if (prev.id === this.props.id) return;
    Native.unregisterAnchor(prev.id);
    this.measure();
  }

  override componentWillUnmount() {
    Native.unregisterAnchor(this.props.id);
  }

  override render() {
    return (
      // collapsable={false}: a plain wrapper View would otherwise be flattened away and have nothing to measure.
      <View ref={(v) => { this.view = v; }} collapsable={false} onLayout={this.measure}>
        {this.props.children}
      </View>
    );
  }
}
