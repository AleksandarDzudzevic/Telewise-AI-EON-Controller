import {
  Host,
  SingleChoiceSegmentedButtonRow,
  SegmentedButton,
  Text,
} from '@expo/ui/jetpack-compose'
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers'
import { modes, type ModeProps } from './modes'
import { colors } from './theme'

export function ModePicker({ value, onChange }: ModeProps) {
  return (
    <Host colorScheme="dark" style={{ height: 52 }}>
      <SingleChoiceSegmentedButtonRow modifiers={[fillMaxWidth()]}>
        {modes.map((mode) => (
          <SegmentedButton
            key={mode}
            selected={value === mode}
            onClick={() => onChange(mode)}
            colors={{
              activeContainerColor: colors.accent,
              activeContentColor: colors.ink,
              inactiveContainerColor: colors.surface,
              inactiveContentColor: colors.primary,
              activeBorderColor: colors.stroke,
              inactiveBorderColor: colors.stroke,
            }}
          >
            <SegmentedButton.Label>
              <Text>{mode}</Text>
            </SegmentedButton.Label>
          </SegmentedButton>
        ))}
      </SingleChoiceSegmentedButtonRow>
    </Host>
  )
}
