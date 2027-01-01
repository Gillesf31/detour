import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { FieldError } from './field-error';

const meta: Meta<FieldError> = {
  title: 'Forms/Field error',
  component: FieldError,
  decorators: [moduleMetadata({ imports: [TranslocoPipe] })],
  render: (args) => ({
    props: args,
    template: `<dt-field-error [message]="message | transloco" />`,
  }),
};
export default meta;
export const Required: StoryObj<FieldError> = {
  args: { message: 'contact.errors.message.missing' },
};
export const Retry: StoryObj<FieldError> = {
  args: { message: 'preview.failed' },
};
