import type { ComponentType } from "react"
import type { ScreenInfo } from "./lab.ts"
import * as CanvasChart from "./screens/CanvasChart.tsx"
import * as ColorPicker from "./screens/ColorPicker.tsx"
import * as CommandPalette from "./screens/CommandPalette.tsx"
import * as DatesMantine from "./screens/DatesMantine.tsx"
import * as DatesMUI from "./screens/DatesMUI.tsx"
import * as DatesReactAria from "./screens/DatesReactAria.tsx"
import * as DragAndDrop from "./screens/DragAndDrop.tsx"
import * as Editors from "./screens/Editors.tsx"
import * as Frames from "./screens/Frames.tsx"
import * as ListsFeed from "./screens/ListsFeed.tsx"
import * as ListsReactWindow from "./screens/ListsReactWindow.tsx"
import * as ListsTanStackVirtual from "./screens/ListsTanStackVirtual.tsx"
import * as LiveList from "./screens/LiveList.tsx"
import * as MenusMUI from "./screens/MenusMUI.tsx"
import * as MenusRadix from "./screens/MenusRadix.tsx"
import * as Overlays from "./screens/Overlays.tsx"
import * as SelectsMantine from "./screens/SelectsMantine.tsx"
import * as SelectsMUI from "./screens/SelectsMUI.tsx"
import * as SelectsReactSelect from "./screens/SelectsReactSelect.tsx"
import * as Sliders from "./screens/Sliders.tsx"
import * as TablesMUIX from "./screens/TablesMUIX.tsx"
import * as TablesTanStack from "./screens/TablesTanStack.tsx"
import * as Tree from "./screens/Tree.tsx"
import * as Upload from "./screens/Upload.tsx"
import * as WebComponent from "./screens/WebComponent.tsx"
import * as Wizard from "./screens/Wizard.tsx"

type Module = { info: Omit<ScreenInfo, "path">; Component: ComponentType }

const MODULES: Module[] = [
  SelectsMantine,
  SelectsReactSelect,
  SelectsMUI,
  TablesMUIX,
  TablesTanStack,
  DatesMUI,
  DatesReactAria,
  DatesMantine,
  ListsTanStackVirtual,
  ListsReactWindow,
  ListsFeed,
  MenusRadix,
  MenusMUI,
  Sliders,
  DragAndDrop,
  Editors,
  Overlays,
  Wizard,
  Tree,
  Upload,
  CommandPalette,
  LiveList,
  CanvasChart,
  ColorPicker,
  Frames,
  WebComponent,
]

const SCREENS = MODULES.map(({ info, Component }) => ({ ...info, path: `/${info.id}`, Component }))

export { SCREENS }
