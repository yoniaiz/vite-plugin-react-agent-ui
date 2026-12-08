import { Card, Radio, RangeSlider, Slider, Stack, Text } from "@mantine/core"
import { Page } from "../Page.tsx"
import { useStore } from "../store.ts"

const THEMES = ["Light", "Dark", "System"]

function Display() {
  const display = useStore((state) => state.display)
  const setDisplay = useStore((state) => state.setDisplay)

  return (
    <Page page="display" title="Sliders and a radio group" description="A Mantine slider, a two-thumb range slider in steps of 5, and a radio group. The agent sets a slider with its keys and reads the number back.">
      <Card withBorder radius="md" padding="lg">
        <Stack gap="xl">
          <Stack gap={4}>
            <Text size="sm" fw={500}>
              Volume
            </Text>
            <Slider thumbLabel="Volume" value={display.volume} onChange={(volume) => setDisplay({ volume })} />
          </Stack>
          <Stack gap={4}>
            <Text size="sm" fw={500}>
              Price range
            </Text>
            <RangeSlider
              thumbFromLabel="Minimum price"
              thumbToLabel="Maximum price"
              step={5}
              minRange={5}
              value={display.price}
              onChange={(price) => setDisplay({ price })}
            />
          </Stack>
          <Radio.Group label="Theme" value={display.theme} onChange={(theme) => setDisplay({ theme })}>
            <Stack gap={6} mt={6}>
              {THEMES.map((theme) => (
                <Radio key={theme} value={theme} label={theme} />
              ))}
            </Stack>
          </Radio.Group>
          <Text size="sm" c="dimmed" data-testid="display">
            Volume {display.volume} · price {display.price[0]} to {display.price[1]} · theme {display.theme}
          </Text>
        </Stack>
      </Card>
    </Page>
  )
}

export { Display }
