---
name: inspect-before-css
description: Look at what the browser actually rendered before writing or changing CSS, then confirm the change landed. Use when fixing a style that "isn't applying", a color/spacing/alignment that looks wrong, a component-library element (Ant Design, MUI, Radix, shadcn) you need to restyle, z-index or overflow problems, or any CSS edit where the user would otherwise have to open DevTools and paste HTML back. Works with Chrome DevTools MCP, browser-inspector-mcp, or Claude in Chrome.
---

# Inspect before CSS

Source files describe what was intended. The browser shows what was built. Component libraries generate their own class names at runtime, wrappers add padding you can't see in the JSX, and a rule you edit may never reach the element. When the AI writes CSS from the source alone, it edits the wrong rule and asks the user to check the browser, again and again.

The fix is a habit: **inspect, then change, then verify.** Never write a CSS fix from the source file alone when a browser tool is available.

## Which tool to use

Use the first one available in this session:

| Tool | Find the element | Read the cascade | Confirm a change |
|---|---|---|---|
| **Chrome DevTools MCP** (`chrome-devtools` server) | `take_snapshot`, then pick the element's `uid` | `get_css_styles` with that `uid` | Call `get_css_styles` again and compare, or `evaluate_script` with `getComputedStyle` |
| **browser-inspector-mcp** | `browser_inspect` action `dom` with a CSS selector | action `styles` | action `diff` (call once before the edit, once after) |
| **Claude in Chrome** | read the page or find the element | run `getComputedStyle(el)` in the page | run it again after the edit |

If none is available, say so. Ask the user to copy the element's HTML and its Styles panel from DevTools rather than guessing.

## The loop

1. **Find the real element.** Get the rendered DOM for the area in question. Note the actual class names and nesting. Expect them to differ from the source: `<Menu>` inside a `<Dropdown>` renders `.ant-dropdown-menu-item`, not `.ant-menu-item`.
2. **Read the cascade on that element.** Which rules match, which declaration wins, which are overridden, and which file and line each comes from. If the property is inherited or constrained by a parent (overflow, width, flex, stacking), check the ancestors too.
3. **Decide what to change.** Edit the rule that actually wins, in the file it comes from. If the winning rule belongs to a library, override it with a selector that matches the rendered class, at the lowest specificity that works.
4. **Make the change in source.**
5. **Verify.** Read the same element again after reload or hot reload. Confirm the property changed to the expected value. If it didn't, go back to step 2. Don't tell the user it's fixed until the browser says so.

## What to check first when a style "isn't applying"

Ask in this order. Each one is cheaper than the next.

1. **Am I targeting the right element?** Most failed fixes edit a parent or sibling. An icon inside a title has its own color rule; changing the title's color does nothing to it.
2. **Did my rule match at all?** If it's missing from the matched rules, the selector is wrong (hashed CSS Modules names, runtime library classes, a typo).
3. **Did it match but lose?** Look for the overriding declaration and its source. Don't add `!important` to win. That's a sign you're guessing. Fix the specificity or edit the winning rule.
4. **Is the value already what I think it should be?** Text can look bold at weight 400. Check the computed value before "fixing" it.
5. **Is a parent the real constraint?** Overflow, a fixed width, flex alignment, or a stacking context on an ancestor (`opacity < 1`, `transform`, `position` plus `z-index`) can cancel the element's own styles.
6. **Is it rendered somewhere else?** Dropdowns, modals, tooltips and popovers usually render in a portal at the end of `body`, not inside their parent.

## Spacing and alignment

Measure from rendered positions, not from the CSS you can read. Library list items often carry their own internal padding, so aligning a label to a list means matching the text's rendered left edge, not the container's padding value.

## Reporting back

Tell the user what the browser showed and what changed, in a line or two: "The icon has its own color rule (`.panel__header-icon`, `panel.scss:42`). Changed it to the brand token. Confirmed: color is now `#B5421D`."
