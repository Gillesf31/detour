import type { Meta, StoryObj } from '@storybook/angular';
import type { PhotoView } from '../photo-carousel/photo-carousel';
import { PhotoViewer } from './photo-viewer';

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
 * A place's photos over the whole window, opened from the place card's
 * full-screen button on computers (see "Places/Place card").
 */
const meta = {
  title: 'Places/Photo viewer',
  component: PhotoViewer,
  parameters: { layout: 'fullscreen' },
  args: { photos: roundTop, start: 0 },
} satisfies Meta<PhotoViewer>;

export default meta;
type Story = StoryObj<PhotoViewer>;

export const SeveralPhotos: Story = {};

export const OnePhoto: Story = { args: { photos: [roundTop[0]] } };
