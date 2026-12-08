import { useState } from "react"
import { HexColorInput, HexColorPicker } from "react-colorful"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "color-picker"

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 16,
  patternName: "Color pickers",
  library: "react-colorful 5",
  title: "Brand",
  summary: "react-colorful's HexColorPicker (a saturation area and a hue slider) with its HexColorInput.",
  cases: [{ id: "hex-field", library: "react-colorful HexColorInput", task: "Set the brand color to #3366ff and save.", check: (s) => same(s.saved, "#3366ff", "Saved brand color") }],
}

function ColorPicker() {
  const [color, setColor] = useState("#aa2244")
  return (
    <Screen title={info.title} summary={info.summary}>
      <div className="stack narrow">
        <HexColorPicker color={color} onChange={setColor} />
        <label className="field">
          Brand color
          <HexColorInput color={color} onChange={setColor} prefixed />
        </label>
        <div className="swatch" style={{ background: color }} />
        <button className="primary" onClick={() => lab.report(ID, { saved: color.toLowerCase() })}>
          Save
        </button>
      </div>
    </Screen>
  )
}

export { info, ColorPicker as Component }
