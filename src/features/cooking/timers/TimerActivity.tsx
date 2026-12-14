// The lock-screen window for a running cooking timer (an iOS Live Activity), and
// its Dynamic Island versions. iOS counts the time down by itself, so it keeps
// ticking while the app is closed; the app only updates it when the timer is
// paused, resumed, given another minute, or removed.
//
// Everything inside the function marked 'widget' runs in iOS's widget runtime,
// not in the app: it may only use @expo/ui/swift-ui components and modifiers,
// and must not reference anything outside the function.
import { HStack, Image, ProgressView, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  activityBackgroundTint,
  font,
  foregroundStyle,
  lineLimit,
  monospacedDigit,
  padding,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

export type TimerActivityProps = {
  /** The recipe's name. */
  recipe: string;
  /** What the timer is for, e.g. "Step 3". */
  label: string;
  /** When the timer started counting (ms since 1970), for the progress bar. */
  start: number;
  /** When it rings (ms since 1970). While paused: when it would ring if resumed now. */
  end: number;
  /** When it was paused (ms since 1970), or 0 while running. */
  pausedAt: number;
  /** Shown once the time is up, e.g. "Time's up!". */
  doneText: string;
  /** Shown while paused, e.g. "Paused". */
  pausedText: string;
};

const TimerActivityLayout = (props: TimerActivityProps, environment: LiveActivityEnvironment) => {
  'widget';
  // Sapphire night: the app's dark palette, so it reads well on any wallpaper.
  const ivory = '#F6F0E2';
  const champagne = '#C2A16B';
  const soft = '#B9BBC6';
  const range = { lower: new Date(props.start), upper: new Date(props.end) };
  const paused = props.pausedAt > 0;
  const done = !paused && environment.isStale;
  const status = done ? props.doneText : paused ? props.pausedText : '';

  const clock = (size: number) =>
    done ? (
      <Text modifiers={[font({ size, weight: 'semibold', design: 'rounded' }), foregroundStyle(champagne)]}>
        {props.doneText}
      </Text>
    ) : (
      <Text
        timerInterval={range}
        countsDown
        pauseTime={paused ? new Date(props.pausedAt) : undefined}
        modifiers={[font({ size, weight: 'semibold', design: 'rounded' }), monospacedDigit(), foregroundStyle(ivory)]}
      />
    );

  return {
    banner: (
      <VStack spacing={8} modifiers={[padding({ all: 16 }), activityBackgroundTint('#171A26')]}>
        <HStack spacing={10}>
          <Image systemName={done ? 'bell.fill' : 'timer'} modifiers={[foregroundStyle(champagne), font({ size: 22 })]} />
          <VStack alignment="leading" spacing={2}>
            <Text modifiers={[font({ size: 13, weight: 'medium' }), foregroundStyle(soft), lineLimit(1)]}>
              {props.recipe}
            </Text>
            <Text modifiers={[font({ size: 17, weight: 'semibold' }), foregroundStyle(ivory), lineLimit(1)]}>
              {status ? `${props.label} · ${status}` : props.label}
            </Text>
          </VStack>
          <Spacer />
          {clock(34)}
        </HStack>
        {done ? null : <ProgressView timerInterval={range} countsDown modifiers={[tint(champagne)]} />}
      </VStack>
    ),
    compactLeading: <Image systemName={done ? 'bell.fill' : 'timer'} modifiers={[foregroundStyle(champagne)]} />,
    compactTrailing: done ? (
      <Image systemName="checkmark" modifiers={[foregroundStyle(champagne)]} />
    ) : (
      <Text
        timerInterval={range}
        countsDown
        pauseTime={paused ? new Date(props.pausedAt) : undefined}
        modifiers={[monospacedDigit(), foregroundStyle(ivory), font({ size: 15, weight: 'semibold' })]}
      />
    ),
    minimal: <Image systemName={done ? 'bell.fill' : 'timer'} modifiers={[foregroundStyle(champagne)]} />,
    expandedLeading: (
      <VStack alignment="leading" spacing={2} modifiers={[padding({ leading: 4 })]}>
        <Text modifiers={[font({ size: 13 }), foregroundStyle(soft), lineLimit(1)]}>{props.recipe}</Text>
        <Text modifiers={[font({ size: 16, weight: 'semibold' }), foregroundStyle(ivory), lineLimit(1)]}>
          {props.label}
        </Text>
      </VStack>
    ),
    expandedTrailing: clock(28),
    expandedBottom: done ? (
      <Text modifiers={[font({ size: 15 }), foregroundStyle(champagne)]}>{props.doneText}</Text>
    ) : (
      <ProgressView timerInterval={range} countsDown modifiers={[tint(champagne), padding({ horizontal: 4 })]} />
    ),
  };
};

export const TimerActivity = createLiveActivity<TimerActivityProps>('CookingTimer', TimerActivityLayout);
