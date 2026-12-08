import "@mantine/core/styles.css"
import { Radio as BaseRadio } from "@base-ui/react/radio"
import { RadioGroup as BaseRadioGroup } from "@base-ui/react/radio-group"
import { Slider as BaseSlider } from "@base-ui/react/slider"
import { MantineProvider, Slider as MantineSlider } from "@mantine/core"
import FormControlLabel from "@mui/material/FormControlLabel"
import FormLabel from "@mui/material/FormLabel"
import MUIRadio from "@mui/material/Radio"
import MUIRadioGroup from "@mui/material/RadioGroup"
import MUISlider from "@mui/material/Slider"
import { RadioGroup, Slider } from "radix-ui"
import * as React from "react"
import { createRoot } from "react-dom/client"

function store(key: string, value: unknown) {
  ;(window as unknown as Record<string, unknown>)[key] = value
}

const thumb = { display: "block", width: 16, height: 16, borderRadius: 8, background: "#333" }
const track = { position: "relative" as const, flexGrow: 1, height: 4, background: "#ccc" }
const root = { position: "relative" as const, display: "flex", alignItems: "center", width: 300, height: 20, touchAction: "none" }

function RadixSliders() {
  const [volume, setVolume] = React.useState([30])
  const [price, setPrice] = React.useState([10, 90])
  const [retention, setRetention] = React.useState([30])
  return (
    <section aria-label="Radix">
      <p>Volume: {volume[0]}</p>
      <Slider.Root style={root} value={volume} max={100} step={1} onValueChange={(value) => (setVolume(value), store("__volume", value[0]))}>
        <Slider.Track style={track}>
          <Slider.Range style={{ position: "absolute", height: "100%", background: "#333" }} />
        </Slider.Track>
        <Slider.Thumb style={thumb} aria-label="Volume" />
      </Slider.Root>
      <p>
        Price: ${price[0]} – ${price[1]}
      </p>
      <Slider.Root style={root} value={price} max={100} step={5} minStepsBetweenThumbs={1} onValueChange={(value) => (setPrice(value), store("__price", value))}>
        <Slider.Track style={track}>
          <Slider.Range style={{ position: "absolute", height: "100%", background: "#333" }} />
        </Slider.Track>
        <Slider.Thumb style={thumb} aria-label="Minimum price" />
        <Slider.Thumb style={thumb} aria-label="Maximum price" />
      </Slider.Root>
      <p>Retention</p>
      <Slider.Root style={root} value={retention} min={1} max={365} step={1} onValueChange={(value) => (setRetention(value), store("__retention", value[0]))}>
        <Slider.Track style={track} />
        <Slider.Thumb style={thumb} aria-label="Retention" aria-valuetext={`${retention[0]} days`} />
      </Slider.Root>
    </section>
  )
}

function BaseSliders() {
  return (
    <section aria-label="Base UI">
      <BaseSlider.Root defaultValue={20} step={5} onValueChange={(value) => store("__contrast", value)}>
        <BaseSlider.Control style={{ ...root }}>
          <BaseSlider.Track style={track}>
            <BaseSlider.Indicator style={{ background: "#333", height: "100%" }} />
            <BaseSlider.Thumb style={thumb} aria-label="Contrast" />
          </BaseSlider.Track>
        </BaseSlider.Control>
      </BaseSlider.Root>
    </section>
  )
}

function MUISliders() {
  const [brightness, setBrightness] = React.useState(60)
  return (
    <section aria-label="MUI">
      <p id="brightness-label">Brightness</p>
      <MUISlider
        sx={{ width: 300 }}
        aria-labelledby="brightness-label"
        value={brightness}
        step={10}
        marks
        min={0}
        max={100}
        onChange={(_, value) => (setBrightness(value as number), store("__brightness", value))}
      />
    </section>
  )
}

function MantineSliders() {
  return (
    <section aria-label="Mantine" style={{ width: 300 }}>
      <p>Opacity</p>
      <MantineSlider thumbLabel="Opacity" defaultValue={100} onChange={(value) => store("__opacity", value)} />
    </section>
  )
}

function NativeInputs() {
  const [zoom, setZoom] = React.useState(100)
  return (
    <section aria-label="Native">
      <label>
        Zoom
        <input type="range" min={50} max={200} step={10} value={zoom} onChange={(event) => (setZoom(Number(event.target.value)), store("__zoom", Number(event.target.value)))} />
      </label>
      <label>
        Country
        <select defaultValue="fr" onChange={(event) => store("__country", event.target.value)}>
          <option value="fr">France</option>
          <option value="jp">Japan</option>
          <option value="pt">Portugal</option>
        </select>
      </label>
      <label>
        Toppings
        <select multiple defaultValue={["cheese"]} onChange={(event) => store("__toppings", [...event.target.selectedOptions].map((option) => option.value))}>
          <option value="cheese">Cheese</option>
          <option value="olives">Olives</option>
          <option value="basil">Basil</option>
        </select>
      </label>
      <fieldset>
        <legend>Delivery</legend>
        {["Standard", "Express", "Pickup"].map((option) => (
          <label key={option}>
            <input type="radio" name="delivery" value={option} defaultChecked={option === "Standard"} onChange={() => store("__delivery", option)} />
            {option}
          </label>
        ))}
      </fieldset>
    </section>
  )
}

function Radios() {
  return (
    <section aria-label="Radios">
      <p id="plan-label">Plan</p>
      <RadioGroup.Root aria-labelledby="plan-label" defaultValue="free" onValueChange={(value) => store("__plan", value)}>
        {["Free", "Team", "Enterprise"].map((option) => (
          <label key={option} style={{ display: "flex", gap: 4 }}>
            <RadioGroup.Item value={option.toLowerCase()} style={{ width: 14, height: 14, border: "1px solid #333" }}>
              <RadioGroup.Indicator />
            </RadioGroup.Item>
            {option}
          </label>
        ))}
      </RadioGroup.Root>
      <FormLabel id="size-label">Size</FormLabel>
      <MUIRadioGroup aria-labelledby="size-label" defaultValue="m" onChange={(event) => store("__size", event.target.value)}>
        {[
          ["s", "Small"],
          ["m", "Medium"],
          ["l", "Large"],
        ].map(([value, text]) => (
          <FormControlLabel key={value} value={value} control={<MUIRadio />} label={text} />
        ))}
      </MUIRadioGroup>
      <p id="theme-label">Theme</p>
      <BaseRadioGroup aria-labelledby="theme-label" defaultValue="light" onValueChange={(value) => store("__theme", value)}>
        {["Light", "Dark", "System"].map((option) => (
          <label key={option} style={{ display: "flex", gap: 4 }}>
            <BaseRadio.Root value={option.toLowerCase()} style={{ width: 14, height: 14, border: "1px solid #333" }}>
              <BaseRadio.Indicator />
            </BaseRadio.Root>
            {option}
          </label>
        ))}
      </BaseRadioGroup>
    </section>
  )
}

function SignaturePad() {
  return (
    <section aria-label="Agreement">
      <label htmlFor="signer">Full name</label>
      <input id="signer" />
      <div className="signature-pad">
        <p>Sign here</p>
        <canvas width={300} height={80} style={{ border: "1px solid #333" }} />
      </div>
      <button onClick={() => store("__signed", true)}>Submit agreement</button>
    </section>
  )
}

function Inputs() {
  return (
    <MantineProvider>
      <RadixSliders />
      <BaseSliders />
      <MUISliders />
      <MantineSliders />
      <NativeInputs />
      <Radios />
      <SignaturePad />
    </MantineProvider>
  )
}

export function mount(el: HTMLElement) {
  createRoot(el).render(<Inputs />)
}
