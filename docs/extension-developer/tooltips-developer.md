# Tooltips — Extension Developer Guide

Technical reference for developers who want to understand, modify, or extend the HelpButton.qs tooltip feature.

---

## Table of Contents

1. [Architecture](#architecture)
2. [Data Model](#data-model)
3. [Markdown Renderer](#markdown-renderer)
4. [Security — Allowed URI Prefixes](#security--allowed-uri-prefixes)
5. [Theme System](#theme-system)
6. [Injection Lifecycle](#injection-lifecycle)
7. [Platform Adapters](#platform-adapters)
8. [Dynamic Object Dropdown](#dynamic-object-dropdown)
9. [Adding New Icons](#adding-new-icons)
10. [CSS Custom Properties](#css-custom-properties)
11. [Extending the Feature](#extending-the-feature)

---

## Architecture

The tooltip feature spans several files, each with a single responsibility:

```
src/
├── ext.js                          # Property panel: Tooltips accordion + getObjectList()
├── index.js                        # Supernova entry: calls injectTooltips/destroyTooltips
├── object-properties.js            # Default layout: tooltips: [], security: { allowedUriPatterns: '' }
├── theme/
│   └── presets.js                  # tooltipDefaults per preset + applyPreset() tooltip block
├── property-panel/
│   ├── tooltips-section.js         # Tooltips accordion content
│   └── security-section.js         # Security accordion: Allowed URI prefixes
├── ui/
│   ├── icons.js                    # SVG icon library (ICONS map + makeSvg())
│   ├── tooltip-injector.js         # Main orchestrator: resolve targets, mount icons, wire events
│   ├── tooltip-hover.js            # Hover popup: create, position, show/hide with delay
│   └── tooltip-dialog.js           # Click dialog: modal with backdrop, Markdown body
├── util/
│   ├── color.js                    # toPickerObj() + resolveColor()
│   └── markdown.js                 # Markdown-to-HTML converter (DOMPurify + filterMediaUris)
├── platform/
│   ├── client-managed.js           # getObjectSelector(), getSheetObjects(), getCurrentSheetId()
│   ├── cloud.js                    # Same API surface for Qlik Cloud
│   └── selectors.js                # CSS selector constants per platform
└── style.css                       # All tooltip CSS (.hbqs-tooltip-*)
```

### Key Dependencies

- **tooltip-injector.js** imports from `tooltip-hover.js`, `tooltip-dialog.js`, `icons.js`, `color.js`
- **ext.js** imports `ICON_NAMES` from `icons.js` and `toPickerObj` from `color.js`
- **presets.js** imports `toPickerObj` from `color.js`

---

## Data Model

Each tooltip is stored as an item in the `layout.tooltips` array. The full property shape:

```javascript
{
    // Identity
    tooltipLabel: 'Revenue chart help',      // Display name in property panel list

    // Target
    targetType: 'object',                     // 'object' | 'css'
    targetObjectId: 'abc123-def456',          // Qlik object ID (when targetType === 'object')
    targetCssSelector: '',                    // CSS selector (when targetType === 'css')

    // Visibility
    showCondition: '',                        // expression: 'optional' — evaluated; 0 or 'False' hides the tooltip

    // Icon appearance
    iconName: 'info',                         // Icon key from ICONS map
    iconSize: 20,                             // px
    iconPosition: 'top-right',               // Placement on target element
    iconColor: { color: '#ffffff', index: '-1' },           // SVG fill (color-picker object)
    iconBackgroundColor: { color: '#165a9b', index: '-1' }, // Circle background

    // Hover popup
    hoverContent: '### Quick help\nThis chart shows...',   // Markdown

    // Click dialog
    dialogEnabled: true,
    dialogTitle: 'Revenue by Region',
    dialogContent: '## Detailed explanation\n...',          // Markdown
    dialogSize: 'medium',                                   // 'small' | 'medium' | 'large' | 'x-large'

    // Theme colors — hover popup
    hoverBackgroundColor: { color: '#ffffff', index: '-1' },
    hoverTextColor: { color: '#1f2937', index: '-1' },
    hoverBorderColor: { color: '#d1d5db', index: '-1' },

    // Theme colors — dialog
    dialogHeaderBackgroundColor: { color: '#f9fafb', index: '-1' },
    dialogHeaderTextColor: { color: '#111827', index: '-1' },
    dialogBodyBackgroundColor: { color: '#ffffff', index: '-1' },
    dialogBodyTextColor: { color: '#374151', index: '-1' },

    // Internal — set by applyPreset() / applyPresetToNewTooltips()
    _themedPreset: 'corporateBlue',           // Tracks which preset was last applied
}
```

The extension-level security property lives outside the `tooltips` array, at the top level of the layout:

```javascript
// layout.security
{
    allowedUriPatterns: '',   // Comma-separated URL prefixes; empty = allow all
}
```

The default value is an empty string, which allows all `https://` sources.

Color properties use the Qlik color-picker object format (`{ color: '#rrggbb', index: '-1' }`), which is the native format for the `color-picker` component in the property panel.

---

## Markdown Renderer

Tooltip hover content and dialog body content are both rendered from Markdown by `util/markdown.js`. The converter is intentionally minimal (zero runtime dependencies beyond DOMPurify) to keep the bundle small.

### Code spans: taken out first

Code spans (`` `code` ``) are taken out of the text before any other step. Each one waits as a placeholder while the other steps run, and comes back as a `<code>` element just before DOMPurify. Its `&`, `<` and `>` are escaped when it is taken out, so a code span shows exactly as written, as in CommonMark: no raw HTML, no `@[title](url)` shorthand, and no bold, italic or links apply inside it. This keeps Qlik set analysis such as `Sum({<Region={'North'}>} Sales)` intact. Without it, the partial escape below would keep `<Region={'North'}>` as a tag, and DOMPurify would remove it.

A code span is a backtick, text without a backtick, and a backtick. The text may go over a line break, but not onto a line that starts a new block: an empty line, a list item, a heading, a blockquote or a rule. Inside a tag, for example in an image's alt text or a link's URL, an element cannot go there, so a code span goes back as written, backticks included.

### HTML escape strategy

Rather than escaping all `<` and `>` characters, the converter uses a **partial escape** that preserves valid HTML tags:

```javascript
// Escape bare & and < that are NOT part of an existing HTML tag
text = text.replace(/&(?!#?\w+;)/g, '&amp;').replace(/<(?![/a-zA-Z!])/g, '&lt;');
```

This means authors can write raw `<iframe>` or `<video>` elements directly in their content fields and they will pass through to the DOMPurify stage rather than being escaped into visible text.

Outside code spans, the converter cannot tell such text from raw HTML: `<Region={'North'}>` written there is still read as a tag, so that text is lost or garbled. Authors should put set analysis, and any other text in angle brackets, in a code span.

### Video shorthand: `@[title](url)`

The `@[title](url)` pattern is processed **before** the HTML escape pass. Recognized URLs are converted to safe iframe or video element strings:

| Input URL                                     | Output                                                 |
| --------------------------------------------- | ------------------------------------------------------ |
| `youtube.com/watch?v=ID` or `youtu.be/ID`     | `<iframe src="https://www.youtube.com/embed/ID" ...>`  |
| `vimeo.com/ID` or `player.vimeo.com/video/ID` | `<iframe src="https://player.vimeo.com/video/ID" ...>` |
| URL ending in `.mp4`, `.webm`, or `.ogg`      | `<video controls ...><source src="..."></video>`       |
| Any other host                                | _(empty — silently ignored for security)_              |

The generated iframes are wrapped in a `<div class="hbqs-video-wrapper">` which provides the 16:9 aspect-ratio responsive container via CSS.

### DOMPurify sanitization

After the Markdown rules run, the full HTML is passed through [DOMPurify](https://github.com/cure53/DOMPurify):

```javascript
DOMPurify.sanitize(html, {
    ADD_TAGS: ['iframe', 'video', 'source'],
    ADD_ATTR: [
        'target',
        'rel',
        'style',
        'frameborder',
        'controls',
        'autoplay',
        'muted',
        'loop',
        'poster',
        'preload',
        'playsinline',
        'allowfullscreen',
        'allow',
        'loading',
        'referrerpolicy',
    ],
});
```

`iframe` is not in DOMPurify's default safe-tag list, so it must be explicitly added. `video` and `source` are already in it, and are listed so that the configuration says what tooltips may contain. All other potentially dangerous tags (e.g. `<script>`, `<object>`, `<embed>`) are stripped by default.

### URI filter: `filterMediaUris()`

After DOMPurify runs, an optional URI allowlist filter checks every media element that loads a URL. It runs only when `allowedUriPatterns` has at least one prefix. The rules:

- `iframe`, `source` and `track`: removed when their `src` does not match a prefix.
- `video` and `audio` with a `src` of their own, even an empty one: removed when that `src` does not match. A browser then plays only that `src` and ignores the `source` children.
- `video` and `audio` with no `src`: judged by their `source` children. They stay when at least one direct `source` child is left, and are removed when none is. A browser uses only `source` elements that are direct children. The `@[title](url)` shorthand always builds a video like this.
- `poster` on a `video`: removed when it does not match. The video stays.
- The `hbqs-video-wrapper` `div` of a video embed: removed when the filter left it empty, so that no empty (for YouTube and Vimeo: black) box is shown.

A URL matches a prefix when it starts with it. A prefix that is only an origin, such as `https://media.example.com`, must also be followed by `/`, `?`, `#` or the end of the URL, so that it does not match `https://media.example.com.attacker.net/`. That check is in `isAllowedUri()`, next to `filterMediaUris()` in `util/markdown.js`, which is the place to read the code.

`img` is not filtered.

The `allowedUriPatterns` value comes from `layout.security.allowedUriPatterns`, which is read in `injectTooltips()` and stored in the module-level `activeAllowedUriPatterns` variable. It is forwarded to both `showHover()` and `openTooltipDialog()` and ultimately passed as `options.allowedUriPatterns` to `markdownToHtml()`.

### Call signature

```javascript
markdownToHtml(md, { allowedUriPatterns });
```

The `options` object is optional. Omitting it (e.g. in the live preview of the Markdown editor toolbar) is equivalent to `allowedUriPatterns = ''`, which allows all sources.

---

## Security — Allowed URI Prefixes

### Property panel

`property-panel/security-section.js` defines the **Security** accordion section. It writes to `layout.security.allowedUriPatterns`:

```javascript
{
    ref: 'security.allowedUriPatterns',
    type: 'string',
    component: 'textarea',
    defaultValue: '',
    placeholder: 'https://www.youtube.com/embed/, https://player.vimeo.com/video/, /content/Default/',
}
```

### Data flow

```
layout.security.allowedUriPatterns          (Qlik layout — set via property panel)
    ↓
injectTooltips(layout, adapter, platform)   (tooltip-injector.js)
    activeAllowedUriPatterns = layout.security?.allowedUriPatterns ?? ''
    ↓
mountTooltipIcon()  →  showHover(..., activeAllowedUriPatterns)
                    →  openTooltipDialog({ ..., allowedUriPatterns: activeAllowedUriPatterns })
    ↓
markdownToHtml(content, { allowedUriPatterns })
    ↓
DOMPurify.sanitize(html, { ADD_TAGS, ADD_ATTR })
    ↓
filterMediaUris(sanitized, allowedUriPatterns)
```

### Module-level state

The active URI patterns are stored as a module-level variable in `tooltip-injector.js` rather than being threaded through every function signature. This avoids changing the signatures of `mountTooltipIcon` and `startRetryObserver`, which are called from both the initial injection pass and the `MutationObserver` retry path:

```javascript
// Module-level in tooltip-injector.js
let activeAllowedUriPatterns = '';

// Set once per inject cycle
activeAllowedUriPatterns = layout.security?.allowedUriPatterns ?? '';
```

---

## Theme System

### Preset Structure

Each preset in `presets.js` includes a `tooltipDefaults` block:

```javascript
tooltipDefaults: {
    iconColor: toPickerObj('#ffffff'),
    iconBackgroundColor: toPickerObj('#165a9b'),
    hoverBackgroundColor: toPickerObj('#f0f6fc'),
    hoverTextColor: toPickerObj('#0c3256'),
    hoverBorderColor: toPickerObj('#93c5fd'),
    dialogHeaderBackgroundColor: toPickerObj('#0c3256'),
    dialogHeaderTextColor: toPickerObj('#ffcc33'),
    dialogBodyBackgroundColor: toPickerObj('#ffffff'),
    dialogBodyTextColor: toPickerObj('#0c3256'),
}
```

### Color Flow

```
User selects preset
    → applyPreset(data, presetKey)
        → iterates data.tooltips[]
        → writes preset.tooltipDefaults.* into each item
        → stamps item._themedPreset = presetKey
            → color-picker objects stored in layout

User adds a new tooltip (after preset was applied)
    → Qlik property panel creates item with hardcoded defaultValue colors
    → Supernova re-renders with updated layout
    → In edit mode, useEffect in index.js detects items where _themedPreset !== current preset
        → model.getProperties() → applyPresetToNewTooltips(props) → model.setProperties(props)
            → writes active preset colors + stamps _themedPreset
            → persisted via engine API

Extension renders in analysis mode
    → withThemedTooltips(layout)  →  a themed copy if an item lacks the preset, nothing is saved
    → injectTooltips(layout, adapter, platform)
        → mountTooltipIcon(item, targetEl, index)
            → resolveColor(item.iconColor, '#ffffff')  →  icon SVG fill
            → resolveColor(item.iconBackgroundColor, '#165a9b')  →  CSS var
            → resolveColor(item.hoverBackgroundColor, '#ffffff')  →  inline style on popup
            → ...same pattern for all 9 theme colors
```

### applyPresetToNewTooltips()

Exported from `presets.js`, this function is called from a `useEffect` in `index.js` that, in edit mode, watches the layout for unthemed tooltip items. When the Supernova re-renders (e.g. after a new tooltip is added), the effect detects items where `_themedPreset !== layout.themePreset`, fetches the live properties via `model.getProperties()`, applies the preset defaults, and persists via `model.setProperties()`. This ensures newly added tooltips inherit the active theme's colors.

### withThemedTooltips()

Tooltips can also be written without the property panel, for example through the engine API, and then lack `_themedPreset`. Analysis mode must not save anything: a viewer of a published app may not change objects, and Sense shows "Access is denied" if the extension tries. So in analysis mode, `index.js` passes the layout through `withThemedTooltips(layout)`, which gives such tooltips the preset's colors in a copy that is only used for display. They are saved with those colors the next time the sheet is opened in edit mode.

### resolveColor()

The `resolveColor(raw, fallback)` function in `color.js` handles all color formats:

- Color-picker object `{ color: '#abc', index: '-1' }` → `'#abc'`
- Plain string `'#abc'` → `'#abc'`
- `null` / `undefined` / empty → fallback value

---

## Injection Lifecycle

### Mount Phase

```
index.js  Supernova useEffect (analysis mode only)
    ↓
injectTooltips(layout, adapter, platform)
    ↓
destroyTooltips()  ← clean up previous render
    ↓
for each item in layout.tooltips:
    ↓
    isTooltipHidden(item)  ← skip if showCondition is 0, '0', or 'False'
    ↓
    resolveTarget(item, adapter, platform)
        ├─ targetType 'css' → document.querySelector(item.targetCssSelector)
        └─ targetType 'object' → adapter.getObjectSelector(id, codePath) → querySelector
    ↓
    if target found → mountTooltipIcon(item, targetEl, index)
    if not found → push to pendingItems[], start MutationObserver
```

### mountTooltipIcon()

1. Ensures target has `position: relative` (adds `.hbqs-tooltip-target`)
2. Creates a `<div>` with class `.hbqs-tooltip-trigger`, unique ID, ARIA attributes
3. Applies icon color, background, size via CSS custom properties
4. Renders SVG via `makeSvg(iconName, size, color)`
5. Positions icon via `applyPosition(iconEl, item)` — sets absolute CSS offsets; for `'percentage'` uses `iconPositionX`/`iconPositionY` with `translate(-50%, -50%)` so the icon's _center_ lands at the given percentages
6. If `iconFloating` is `true`, adds the `--floating` modifier class and calls `enableDrag()` for pointer-based drag-to-move constrained within the parent
7. Resolves all 9 theme colors via `resolveColor()`
8. Attaches event listeners:
    - `mouseenter` → `showHover(iconEl, content, hoverColors)`
    - `mouseleave` → `scheduleHide()`
    - `click` → `openTooltipDialog({...options, ...dialogColors})`
    - `keydown` (Enter/Space) → same as click

### applyPosition()

`applyPosition(iconEl, item)` resets all positioning styles then applies the correct offsets for the chosen position:

| `item.iconPosition` | Positioning applied                        |
| ------------------- | ------------------------------------------ |
| `top-left`          | `top: 4px; left: 4px`                      |
| `top-center`        | `top: 4px; left: 50%; translateX(-50%)`    |
| `top-right`         | `top: 4px; right: 4px`                     |
| `center-left`       | `top: 50%; left: 4px; translateY(-50%)`    |
| `center-right`      | `top: 50%; right: 4px; translateY(-50%)`   |
| `bottom-left`       | `bottom: 4px; left: 4px`                   |
| `bottom-center`     | `bottom: 4px; left: 50%; translateX(-50%)` |
| `bottom-right`      | `bottom: 4px; right: 4px`                  |
| `percentage`        | `left: X%; top: Y%; translate(-50%, -50%)` |

Translate values are set via the `--hbqs-tt-translate` CSS custom property, which is consumed by the `.hbqs-tooltip-trigger` rule.

### enableDrag()

When `iconFloating` is `true`, pointer events make the icon draggable within its parent element:

1. `pointerdown` converts any `right`/`bottom` positioning into explicit `left`/`top` values, captures the pointer, and records the starting coordinates.
2. `pointermove` updates `left`/`top`, clamped to the parent bounds. A 5 px dead-zone prevents accidental drags from triggering.
3. `pointerup` releases the capture. If the pointer moved past the threshold, a capture-phase `click` listener suppresses the dialog-opening click so the two actions don't conflict.

### Cleanup Phase

```
destroyTooltips()
    ↓
Remove all [id^="hbqs-tooltip-"] elements
Remove .hbqs-tooltip-target class from targets
Disconnect MutationObserver
Clear pendingItems
hideHover()
```

### Retry Mechanism

For targets not yet in the DOM (lazy-loaded charts), a `MutationObserver` watches for child additions. When a pending item's target appears, it is mounted automatically. The observer disconnects when all pending items are resolved.

---

## Platform Adapters

The `getObjectSelector()` function in each platform adapter converts a Qlik object ID into a CSS selector.

Both the client-managed and cloud adapters currently use the same DOM pattern for objects:

```javascript
// selectors.js
objectById: function (id) {
  return '.qv-object-' + id;
}
```

Both adapters expose the same API:

- `getObjectSelector(objectId, codePath)` → CSS selector string
- `getCurrentSheetId()` → sheet ID from URL or `qlik.navigation`
- `getSheetObjects(app)` → list of object IDs on current sheet

---

## Dynamic Object Dropdown

The `getObjectList()` async function in `ext.js` populates the target object dropdown using the Enigma Engine API:

```javascript
const getObjectList = async (_data, handler) => {
    const { app } = handler;  // Nebula provides handler.app as the Enigma app

    // 1. Get all objects in the app
    let infos = await app.getAllInfos();

    // 2. Get current sheet ID (from URL regex or qlik.navigation API)
    const sheetId = getCurrentSheetId();

    // 3. If on a sheet, filter to only objects on that sheet
    if (sheetId) {
        const sheetObj = await app.getObject(sheetId);
        const sheetLayout = await sheetObj.getLayout();
        const sheetObjectIds = (sheetLayout.cells || []).map(c => c.name);
        // Also include children (layout containers, etc.)
        // ...
    }

    // 4. Exclude non-visual types
    const excludeTypes = ['sheet', 'story', 'appprops', ...];

    // 5. Enrich titles for items that only show the ID
    // Fetches layout.title for each object

    // 6. Return [{value: objectId, label: "Title (type)"}]
    return items.sort((a, b) => a.label.localeCompare(b.label));
};
```

This function is passed as `options: getObjectList` on the `targetObjectId` property definition, which tells the Qlik property panel to call it asynchronously when the dropdown is opened. When the root property `tooltipShowObjectIds` is true, each label starts with `<objectId> · `, so the ID stays visible when the narrow panel cuts the label off.

### Authoring aids

`ui/target-highlight.js` holds two helpers for finding a tooltip's target while editing:

- `highlightElements(elements)` draws a fixed-position, pulsing overlay over each element and removes it after about 2.6 seconds. It never changes the target's own styles, and it is cut to the area where the target can be seen, so it is never drawn over Qlik's toolbar or property panel. Replacing or clearing a highlight removes its scroll and resize listeners. The **Highlight target on sheet** button calls it through `highlightTooltipTarget()` in `property-panel/tooltips-section.js`, which resolves the target the way `resolveTarget()` in the injector does: the first element matching the CSS selector when there is one, and otherwise the first element matching the target object's selector.
- `setObjectIdBadges(ownerId, enabled, source)` adds an ID badge to each sheet object's element. The supernova component calls it from an effect that runs only in edit mode with `tooltipShowObjectIds` on. Several extension objects can ask for badges; they stay while any of them does. A debounced `MutationObserver` puts badges back after Qlik re-renders an object, and the object list is fetched again only when the set of `qv-object-<id>` classes on the page changes. Refreshes that start while a fetch is running wait for it rather than starting another, and an empty list on a page that has objects is fetched again a few times, since `getObjectList()` answers an engine error with an empty list.

---

## Adding New Icons

Icons are defined in `ui/icons.js` as SVG path data inside a 16×16 viewBox:

```javascript
const ICONS = {
    help: '<path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm..."/>',
    info: '<path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm..."/>',
    lightbulb: '<path d="M8 1a4.5 4.5 0 0 0-1.5 8.74V11.5..."/>',
    // ...
};
```

To add a new icon:

1. Get the SVG path data for a 16×16 viewBox icon.
2. Add a new entry to the `ICONS` object:
    ```javascript
    'my-icon': '<path d="..."/>',
    ```
3. `ICON_NAMES` (`Object.keys(ICONS)`) will automatically include it.
4. The icon will appear in the tooltip icon dropdown in the property panel (unless its name is `close` or `send`, which are filtered out).

---

## CSS Custom Properties

Tooltip trigger icons use CSS custom properties for runtime theming:

| Variable               | Description         | Default        |
| ---------------------- | ------------------- | -------------- |
| `--hbqs-tt-icon-color` | SVG fill color      | `currentColor` |
| `--hbqs-tt-bg-color`   | Circle background   | `#165a9b`      |
| `--hbqs-tt-size`       | Circle width/height | `28px`         |

These are set as inline styles on each `.hbqs-tooltip-trigger` element.

### Modifier Classes

| Class                             | Description                                                                          |
| --------------------------------- | ------------------------------------------------------------------------------------ |
| `.hbqs-tooltip-trigger--floating` | Applied when `iconFloating` is `true`. Sets `cursor: grab` and `touch-action: none`. |
| `.hbqs-tooltip-trigger--dragging` | Applied during an active drag. Disables transitions and sets `cursor: grabbing`.     |

Hover popup and dialog colors are applied as **inline styles** (not CSS custom properties) because each popup/dialog is created dynamically per-tooltip and may have different colors.

---

## Extending the Feature

To add a new configurable property to tooltips, follow this pattern:

### 1. Add the Property to the Panel

In `ext.js`, add a new property definition inside the tooltip `items` object:

```javascript
myNewProp: {
    ref: 'myNewProp',
    label: 'My New Property',
    type: 'string',
    defaultValue: 'default-value',
},
```

### 2. Pass It Through the Injector

In `tooltip-injector.js`, access `item.myNewProp` inside `mountTooltipIcon()` and pass it where needed:

```javascript
const myValue = item.myNewProp || 'default-value';
// Use myValue when creating elements or calling showHover/openTooltipDialog
```

### 3. Consume It in the UI Component

In `tooltip-hover.js` or `tooltip-dialog.js`, update the function signature and use the new value.

### 4. Add Theme Support (Optional)

If the property should be themed:

1. Add it to `tooltipDefaults` in each preset in `presets.js`
2. Add it to the `applyPreset()` tooltip mapping block
3. Add a color-picker (or other component) in the `tooltipColors` expandable in `ext.js`

### 5. Build and Test

```bash
npm run pack:dev && npm run lint
```

---

## Conditional Toolbar Button

The toolbar help button is only rendered when at least one menu item is defined in `layout.menuItems`. If all menu items are removed, the button is automatically destroyed.

This check is at the top of `injectHelpButton()` in `toolbar-injector.js`:

```javascript
const menuItems = layout.menuItems || [];
if (menuItems.length === 0) {
    destroyHelpButton();
    return () => {};
}
```

Tooltips are independent of menu items — they are injected regardless of whether the toolbar button is visible.
