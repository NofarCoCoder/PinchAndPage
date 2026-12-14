/* global jest */
// Native modules that tests import indirectly (through the translations setup).
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// Screen tests (src/__tests__/ui): animation and gesture libraries run as plain components.
// Reanimated 4's own mock needs its native CSS layer, so a small stand-in covers what the app uses.
jest.mock('react-native-reanimated', () => {
  const { View, Text, ScrollView, Image } = require('react-native');
  const identity = (value) => value;
  const animation = new Proxy(function () {}, {
    get: (_target, key) => (key === 'then' ? undefined : () => animation),
    apply: () => animation,
  });
  const Animated = {
    View,
    Text,
    ScrollView,
    Image,
    createAnimatedComponent: identity,
  };
  return {
    __esModule: true,
    default: Animated,
    ...Animated,
    useSharedValue: (value) => ({ value }),
    useAnimatedStyle: (factory) => factory(),
    useDerivedValue: (factory) => ({ value: factory() }),
    useAnimatedScrollHandler: () => () => undefined,
    useReducedMotion: () => false,
    withTiming: identity,
    withSpring: identity,
    withDelay: (_delay, value) => value,
    withSequence: (...values) => values[values.length - 1],
    runOnJS: (fn) => fn,
    cancelAnimation: () => undefined,
    interpolate: (value, input, output) => output[0] + ((value - input[0]) / (input[1] - input[0] || 1)) * (output[1] - output[0]),
    Extrapolation: { CLAMP: 'clamp' },
    cubicBezier: () => identity,
    Easing: new Proxy({}, { get: () => () => identity }),
    ReduceMotion: { System: 'system', Always: 'always', Never: 'never' },
    SlideInDown: animation,
    FadeIn: animation,
    FadeOut: animation,
  };
});
require('react-native-gesture-handler/jestSetup');
