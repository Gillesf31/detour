import {
  BASE_MAP,
  type BaseMap,
  type BaseMapLayer,
} from '@detour/website/places/ui-web';
import {
  applicationConfig,
  argsToTemplate,
  type Meta,
  type StoryObj,
} from '@storybook/angular';
import { rectangle, svg } from 'leaflet';
import { PinPicker, type MapView } from './pin-picker';

/**
 * Stands in for the Détour forest base map, with no network at all: the
 * page's surface colour under the region's border, as in the places map's
 * stories. The colour token follows the Theme toolbar.
 */
const drawnBaseMap: BaseMap = async () => {
  const tilePane = 'tilePane';
  const layer: BaseMapLayer = Object.assign(
    rectangle(
      [
        [-90, -180],
        [90, 180],
      ],
      {
        pane: tilePane,
        renderer: svg({ pane: tilePane }),
        interactive: false,
        stroke: false,
        fillOpacity: 1,
        className: 'fill-surface',
      },
    ),
    { paint: () => undefined },
  );
  return layer.on('add', () => layer.fire('load'));
};

/* Knowlton's beach on Lac Brome, close enough to place the pin. */
const knowltonBeach: MapView = {
  latitude: 45.2155,
  longitude: -72.5134,
  zoom: 15,
};

/** The map fills its box, as in the suggestion page's map area. */
const meta = {
  title: 'Suggestions/Pin picker',
  component: PinPicker,
  decorators: [
    applicationConfig({
      providers: [{ provide: BASE_MAP, useValue: drawnBaseMap }],
    }),
  ],
  parameters: { layout: 'fullscreen' },
  argTypes: {
    moved: { action: 'moved' },
  },
  render: (args) => ({
    props: args,
    template: `<dt-pin-picker class="h-screen" ${argsToTemplate(args)} />`,
  }),
} satisfies Meta<PinPicker>;

export default meta;
type Story = StoryObj<PinPicker>;

/** Opened from a link: too far out to place the pin. */
export const WholeRegion: Story = {};

/** Where the visitor's map was, close enough to place the pin. */
export const StartedAtAView: Story = {
  args: { start: knowltonBeach },
};
