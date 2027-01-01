# Shared web form controls

`EmailField` renders a required email input with a label, optional hint and error. Give each field a unique `fieldId`. Pass the current value and handle `valueChange` in the form. The form owns validation, focus decisions and submission.

`FieldError` announces a translated message. Render it when an error exists and link the input to its ID with `aria-describedby`.

Run `pnpm nx storybook shared-ui-web` on port 4402 or `pnpm nx test shared-ui-web`.
