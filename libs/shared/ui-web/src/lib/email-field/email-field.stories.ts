import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { EmailField } from './email-field';

const meta: Meta<EmailField> = {
  title: 'Forms/Email field',
  component: EmailField,
  decorators: [moduleMetadata({ imports: [TranslocoPipe] })],
  render: (args) => ({
    props: args,
    template: `<dt-email-field fieldId="example" [label]="'contact.email' | transloco"
     [placeholder]="'preview.emailPlaceholder' | transloco"
     [hint]="hint ? ('contact.privacy' | transloco) : ''"
     [error]="error ? ('contact.errors.email.invalid' | transloco) : null"
     [value]="value" [disabled]="disabled" [readOnly]="readOnly" />`,
  }),
  args: { value: '', disabled: false, readOnly: false },
};
export default meta;
type Story = StoryObj<EmailField>;
export const Empty: Story = {};
export const Invalid: Story = { args: { value: 'marie@', error: 'invalid' } };
export const WithHint: Story = { args: { hint: 'privacy' } };
export const ReadOnly: Story = {
  args: { readOnly: true, value: 'marie@example.ca' },
};
export const Disabled: Story = {
  args: { disabled: true, value: 'marie@example.ca' },
};
