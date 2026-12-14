# Calendo Learn design system

A quiet learning workspace built around one real system. The memorable element is an explorable browser-to-database diagram: it turns abstract deployment concepts into something the learner can inspect and break. Lesson text, commands, and personal observations do the rest of the work.

## Tokens

- Paper `#ffffff`, canvas `#f5f7fa`, ink `#172b36`, muted `#61717b`, accent `#087f73`, accent wash `#e7f4ef`. Error and warning roles use readable dark red and amber with explicit labels.
- Be Vietnam Pro for headings and body, with Noto Sans and system fallbacks; system monospace for commands only. Body text starts at 16px with generous line height. Headings use weight and size rather than multicolored words.
- Use 8px spacing increments, 12px control corners, and 20px corners for the learning diagram. Reserve dark surfaces for terminal examples. Use borders rather than repeated card shadows.

## Layout

Desktop uses a narrow course sidebar, a compact utility header, and a wide reading workspace. The home page pairs an introduction and resume action with the system diagram, followed by a continuous numbered learning path. Lesson pages give reading the main column and keep objectives and progress close to exercises. Mobile replaces the sidebar with a focus-trapped menu and stacks everything into one readable column.

```text
course sidebar | search and notebook
               | introduction       explorable system
               | resume learning    request inspector
               | ordered learning path
```

Keep text left aligned, prose at approximately 70 characters, controls at least 44px high, and code horizontally scrollable within its own container. Numbers indicate the real course sequence, not decoration. Illustrations describe actual topology. Do not add unrelated photography, decorative gradients, autoplay motion, fake activity, or a pretend executable terminal.

## Interaction

Let the learner read, predict, inspect, and explain. Preserve complete commands and source references. Copy actions acknowledge success and explain clipboard failure. Notes and exercise completion save on this browser, with explicit save failure states, export, and a confirmed reset. Simulations are labeled and never claim to inspect or control the learner's computer. Knowledge checks explain their reasoning. All controls support keyboard focus, reduced motion, and touch. Keep content readable when interactive enhancements are unavailable.
