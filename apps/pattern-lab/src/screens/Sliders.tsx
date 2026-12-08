import { Slider as MantineSlider, Text } from "@mantine/core"
import MUISlider from "@mui/material/Slider"
import Typography from "@mui/material/Typography"
import { Slider } from "radix-ui"
import { useState } from "react"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "sliders"

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 6,
  patternName: "Sliders and range sliders",
  library: "Radix, MUI, Mantine, native",
  title: "Display settings",
  summary: "A Radix slider and a two-thumb Radix range, an MUI slider with steps of 10, a Mantine slider and a native range input. Measured only: task 31 fixes sliders.",
  cases: [
    { id: "radix", library: "Radix Slider", task: "Set Volume to 70.", check: (s) => same(s.volume, 70, "Volume") },
    { id: "radix-range", library: "Radix Slider, two thumbs", task: "Set the Price range to 20 to 80.", check: (s) => same(s.price, [20, 80], "Price range") },
    { id: "mui", library: "MUI Slider, step 10", task: "Set Brightness to 40.", check: (s) => same(s.brightness, 40, "Brightness") },
    { id: "mantine", library: "Mantine Slider", task: "Set Opacity to 35.", check: (s) => same(s.opacity, 35, "Opacity") },
    { id: "native", library: "input type=range", task: "Set Zoom to 150.", check: (s) => same(s.zoom, 150, "Zoom") },
  ],
}

function Sliders() {
  const [volume, setVolume] = useState([30])
  const [price, setPrice] = useState([10, 90])
  const [brightness, setBrightness] = useState(60)
  const [opacity, setOpacity] = useState(100)
  const [zoom, setZoom] = useState(100)

  return (
    <Screen title={info.title} summary={info.summary}>
      <div className="stack narrow">
        <div className="field">
          <span>Volume: {volume[0]}</span>
          <Slider.Root
            className="slider"
            value={volume}
            max={100}
            step={1}
            onValueChange={(value) => {
              setVolume(value)
              lab.report(ID, { volume: value[0] })
            }}
          >
            <Slider.Track className="slider-track">
              <Slider.Range className="slider-range" />
            </Slider.Track>
            <Slider.Thumb className="slider-thumb" aria-label="Volume" />
          </Slider.Root>
        </div>
        <div className="field">
          <span>
            Price range: ${price[0]} – ${price[1]}
          </span>
          <Slider.Root
            className="slider"
            value={price}
            max={100}
            step={5}
            minStepsBetweenThumbs={1}
            onValueChange={(value) => {
              setPrice(value)
              lab.report(ID, { price: value })
            }}
          >
            <Slider.Track className="slider-track">
              <Slider.Range className="slider-range" />
            </Slider.Track>
            <Slider.Thumb className="slider-thumb" aria-label="Minimum price" />
            <Slider.Thumb className="slider-thumb" aria-label="Maximum price" />
          </Slider.Root>
        </div>
        <div className="field">
          <Typography id="brightness-label">Brightness</Typography>
          <MUISlider
            aria-labelledby="brightness-label"
            value={brightness}
            step={10}
            marks
            min={0}
            max={100}
            valueLabelDisplay="auto"
            onChange={(_, value) => {
              setBrightness(value as number)
              lab.report(ID, { brightness: value })
            }}
          />
        </div>
        <div className="field">
          <Text size="sm">Opacity</Text>
          <MantineSlider
            thumbLabel="Opacity"
            value={opacity}
            onChange={(value) => {
              setOpacity(value)
              lab.report(ID, { opacity: value })
            }}
          />
        </div>
        <label className="field">
          Zoom
          <input
            type="range"
            min={50}
            max={200}
            step={10}
            value={zoom}
            onChange={(event) => {
              setZoom(Number(event.target.value))
              lab.report(ID, { zoom: Number(event.target.value) })
            }}
          />
          <span>{zoom}%</span>
        </label>
      </div>
    </Screen>
  )
}

export { info, Sliders as Component }
