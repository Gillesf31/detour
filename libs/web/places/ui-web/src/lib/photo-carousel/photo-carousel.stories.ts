import {
  componentWrapperDecorator,
  type Meta,
  type StoryObj,
} from '@storybook/angular';
import { PhotoCarousel, type PhotoView } from './photo-carousel';

/** Round Top's photos, as places.json has them. */
const roundTop: PhotoView[] = [
  {
    src: 'places/round-top.webp',
    alt: 'Le Sommet Rond couvert de forêt, vu entre les sapins',
  },
  {
    src: 'places/round-top-2.webp',
    alt: 'Le Sommet Rond enneigé au-dessus des champs, depuis la route 139',
  },
  {
    src: 'places/round-top-3.webp',
    alt: "Le Sommet Rond vu de l'autre rive du lac Brome",
  },
];

/**
 * Only places with several photos get a carousel: the place card shows a
 * single photo on its own (see "Places/Place card").
 */
const meta = {
  title: 'Places/Photo carousel',
  component: PhotoCarousel,
  // As wide as in the place card: the whole screen on phones, the popup's
  // width from `md:` up.
  decorators: [
    componentWrapperDecorator((story) => `<div class="md:w-80">${story}</div>`),
  ],
  args: { photos: roundTop },
} satisfies Meta<PhotoCarousel>;

export default meta;
type Story = StoryObj<PhotoCarousel>;

export const SeveralPhotos: Story = {};
