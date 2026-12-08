const HTML_ATTRIBUTES =
  "accept acceptCharset accessKey action allow allowFullScreen alt as async autoCapitalize autoComplete autoCorrect autoFocus autoPlay autoSave capture cellPadding cellSpacing charSet checked cite className cols colSpan content contentEditable contextMenu controls controlsList coords crossOrigin dangerouslySetInnerHTML dateTime decoding default defaultChecked defaultValue dir disabled disablePictureInPicture disableRemotePlayback download draggable encType enterKeyHint fetchPriority form formAction formEncType formMethod formNoValidate formTarget frameBorder headers height hidden high href hrefLang htmlFor httpEquiv id inert inputMode integrity is itemID itemProp itemRef itemScope itemType kind label lang list loading loop low max maxLength media method min minLength multiple muted name noValidate nonce open optimum pattern placeholder playsInline popover popoverTarget popoverTargetAction poster preload readOnly referrerPolicy rel required reversed role rowSpan rows sandbox scope scrolling selected shape size sizes slot span spellCheck src srcDoc srcLang srcSet start step style summary suppressContentEditableWarning suppressHydrationWarning tabIndex target title translate type useMap value width wrap";
const SVG_ATTRIBUTES =
  "clipPath clipRule cx cy d fill fillOpacity fillRule filter fontFamily fontSize fontWeight gradientTransform gradientUnits markerEnd markerStart mask offset opacity points preserveAspectRatio r rx ry stopColor stopOpacity stroke strokeDasharray strokeDashoffset strokeLinecap strokeLinejoin strokeMiterlimit strokeOpacity strokeWidth textAnchor transform viewBox x x1 x2 xmlns y y1 y2";
const EVENTS =
  "onClick onDoubleClick onChange onInput onSubmit onReset onKeyDown onKeyUp onKeyPress onFocus onBlur onMouseDown onMouseUp onMouseEnter onMouseLeave onMouseMove onMouseOver onMouseOut onPointerDown onPointerUp onPointerEnter onPointerLeave onPointerMove onTouchStart onTouchEnd onTouchMove onScroll onWheel onContextMenu onDrag onDragStart onDragEnd onDragOver onDragEnter onDragLeave onDrop onLoad onError onSelect onCopy onCut onPaste onAnimationEnd onTransitionEnd";

export const DOM_ATTRIBUTES = new Set(`${HTML_ATTRIBUTES} ${SVG_ATTRIBUTES}`.split(" "));

const LOWERCASE_TO_REACT = new Map<string, string>([
  ["class", "className"],
  ["for", "htmlFor"],
  ...[...DOM_ATTRIBUTES, ...EVENTS.split(" ")]
    .filter((name) => name !== name.toLowerCase())
    .map((name) => [name.toLowerCase(), name] as [string, string]),
]);

export function isDOMAttribute(name: string): boolean {
  return /^on[A-Z]/.test(name) || /^(aria|data)-/.test(name) || DOM_ATTRIBUTES.has(name);
}

export function reactAttributeFor(name: string): string | undefined {
  if (/^(aria|data)-/.test(name)) return undefined;
  const lowercase = LOWERCASE_TO_REACT.get(name);
  if (lowercase && lowercase !== name) return lowercase;
  if (!name.includes("-")) return undefined;
  const camel = name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
  return DOM_ATTRIBUTES.has(camel) ? camel : undefined;
}
