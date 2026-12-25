import { Host, Picker, Text } from '@expo/ui/swift-ui'
import { pickerStyle, tag } from '@expo/ui/swift-ui/modifiers'
import { modes, type ModeProps } from './modes'

export function ModePicker({ value, onChange }: ModeProps) {
  return (
    <Host colorScheme="dark" style={{ height: 44 }}>
      <Picker
        label="Controls"
        selection={value}
        onSelectionChange={onChange}
        modifiers={[pickerStyle('segmented')]}
      >
        {modes.map((mode) => (
          <Text key={mode} modifiers={[tag(mode)]}>
            {mode}
          </Text>
        ))}
      </Picker>
    </Host>
  )
}
