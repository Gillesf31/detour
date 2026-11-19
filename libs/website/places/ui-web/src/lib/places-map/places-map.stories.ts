import {
  applicationConfig,
  argsToTemplate,
  type Meta,
  type StoryObj,
} from '@storybook/angular';
import { rectangle, svg } from 'leaflet';
import {
  BASE_MAP,
  PlacesMap,
  type AreaLabel,
  type BaseMap,
  type BaseMapLayer,
  type PlacePin,
} from './places-map';

/**
 * Stands in for the Détour forest base map, with no network at all: the
 * page's surface colour under the region, its border and the pins. Drawn
 * in the tile pane so it stays under them; the colour token follows the
 * Theme toolbar, so `paint` has nothing to do.
 */
function surfaceLayer(): BaseMapLayer {
  const tilePane = 'tilePane';
  return Object.assign(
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
}

/** Drawn as soon as it is on the map. */
const drawnBaseMap: BaseMap = async () => {
  const layer = surfaceLayer();
  return layer.on('add', () => layer.fire('load'));
};

/** Never says it is drawn, so the map keeps saying it is loading. */
const loadingBaseMap: BaseMap = async () => surfaceLayer();

/* Real places from places.json, named as on the French page. */
const lookout: PlacePin = {
  id: 'mont-pinacle-lookout',
  latitude: 45.0384,
  longitude: -72.7867,
  title: 'Vue sur le mont Pinacle',
  family: 'nature',
};
const davignonPark: PlacePin = {
  id: 'davignon-park',
  latitude: 45.2075,
  longitude: -72.7385,
  title: 'Parc Davignon',
  family: 'nature',
};
const roundTop: PlacePin = {
  id: 'round-top',
  latitude: 45.0809,
  longitude: -72.5465,
  title: 'Sommet Rond',
  family: 'nature',
};
/** A few hundred metres from the museum, in Knowlton. */
const douglassBeach: PlacePin = {
  id: 'douglass-beach',
  latitude: 45.2265,
  longitude: -72.524,
  title: 'Plage Douglass',
  family: 'nature',
};
const bromeCountyMuseum: PlacePin = {
  id: 'brome-county-museum',
  latitude: 45.2194,
  longitude: -72.5084,
  title: 'Musée historique du comté de Brome',
  family: 'culture',
};

const apart = [lookout, davignonPark, roundTop];

/* One area of each kind around the region, near its edges. */
const areasAround: AreaLabel[] = [
  {
    name: 'Rouville',
    kind: 'comingSoon',
    latitude: 45.43,
    longitude: -73.1,
  },
  {
    name: 'Memphrémagog',
    kind: 'comingSoon',
    latitude: 45.15,
    longitude: -72.25,
  },
  {
    name: 'Coaticook',
    kind: 'noPlacesYet',
    latitude: 45.1,
    longitude: -71.75,
  },
  {
    name: 'Vermont',
    kind: 'outsideQuebec',
    latitude: 44.9,
    longitude: -72.7,
  },
];

/** The map fills the screen, as on the map page. */
const meta = {
  title: 'Places/Places map',
  component: PlacesMap,
  decorators: [
    applicationConfig({
      providers: [{ provide: BASE_MAP, useValue: drawnBaseMap }],
    }),
  ],
  parameters: { layout: 'fullscreen' },
  args: { pins: apart },
  argTypes: {
    pinSelected: { action: 'pinSelected' },
    mapClicked: { action: 'mapClicked' },
  },
  render: (args) => ({
    props: args,
    template: `<dt-places-map class="h-screen" ${argsToTemplate(args)} />`,
  }),
} satisfies Meta<PlacesMap>;

export default meta;
type Story = StoryObj<PlacesMap>;

export const FewPins: Story = {};

export const GroupedPins: Story = {
  args: { pins: [...apart, douglassBeach, bromeCountyMuseum] },
};

export const AreasAround: Story = {
  args: { areas: areasAround },
};

export const SelectedPin: Story = {
  args: { selectedId: roundTop.id },
};

export const LoadingBaseMap: Story = {
  decorators: [
    applicationConfig({
      providers: [{ provide: BASE_MAP, useValue: loadingBaseMap }],
    }),
  ],
};
