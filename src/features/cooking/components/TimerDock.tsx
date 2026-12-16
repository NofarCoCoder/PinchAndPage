import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { formatClock } from '../utils/stepTimes';
import { remainingOf, timerStore, useTimers, type AlertText, type CookingTimer } from '../timers/timerStore';

import { styles } from './TimerDock.styles';
/**
 * This recipe's running and finished timers, stacked above the cooking controls.
 * Nothing shows until a timer is started; timers of other recipes stay out of it.
 */
export function TimerDock({ recipeId, alertFor }: { recipeId: string; alertFor: (timer: CookingTimer) => AlertText }) {
  const { t } = useTranslation();
  const { timers: all, now } = useTimers();
  const timers = all.filter((timer) => timer.recipeId === recipeId);
  if (!timers.length) return null;

  return (
    <View style={styles.dock} testID="timer-dock">
      {timers.map((timer) => {
        const finished = Boolean(timer.finishedAt);
        const paused = !finished && timer.endsAt === null;
        return (
          <View
            key={timer.id}
            style={[styles.timer, finished && styles.timerFinished]}
            accessibilityLiveRegion={finished ? 'assertive' : 'none'}
            testID={`timer-${timer.id}`}
          >
            <View style={styles.timerText}>
              <Text variant="bodySmall" style={[styles.label, finished && styles.onAlert]} numberOfLines={1}>
                {finished ? `${t('cook.timeUp')} — ${timer.label}` : paused ? `${timer.label} (${t('cook.paused')})` : timer.label}
              </Text>
              <Text variant="h3" style={[styles.clock, finished && styles.onAlert]} testID="timer-clock">
                {formatClock(remainingOf(timer, now) / 1000)}
              </Text>
            </View>
            <View style={styles.actions}>
              {!finished ? (
                <TimerAction
                  label={paused ? t('cook.resume') : t('cook.pause')}
                  glyph={paused ? '▶' : 'II'}
                  onPress={() => (paused ? timerStore.resume(timer.id, alertFor(timer)) : timerStore.pause(timer.id))}
                />
              ) : null}
              <TimerAction
                label={t('cook.addMinute')}
                text={t('cook.addMinute')}
                light={finished}
                onPress={() => timerStore.addMinute(timer.id, alertFor(timer))}
              />
              <TimerAction
                label={finished ? t('cook.done') : t('cook.stopTimer')}
                glyph={finished ? undefined : '×'}
                text={finished ? t('cook.done') : undefined}
                light={finished}
                onPress={() => timerStore.remove(timer.id)}
                testID={finished ? 'timer-done' : 'timer-stop'}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

function TimerAction({
  label,
  glyph,
  text,
  light,
  onPress,
  testID,
}: {
  label: string;
  glyph?: string;
  text?: string;
  light?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [
        styles.action,
        text ? styles.actionWide : null,
        light && styles.actionLight,
        pressed && styles.pressed,
      ]}
      testID={testID}
    >
      <Text variant="bodySmall" style={[styles.actionText, light && styles.actionTextLight]}>
        {text ?? glyph}
      </Text>
    </Pressable>
  );
}
