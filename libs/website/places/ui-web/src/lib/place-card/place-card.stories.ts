import { provideRouter } from '@angular/router';
import {
  applicationConfig,
  type Meta,
  type StoryObj,
} from '@storybook/angular';
import { SEASONS } from '@detour/website/places/domain';
import { PlaceCard, type PlaceCardView } from './place-card';

const onAComputer = (location: string): PlaceCardView['directions'] => [
  {
    app: 'googleMaps',
    href: `https://www.google.com/maps/dir/?api=1&destination=${location}`,
    newTab: true,
  },
];

/** What the French page shares of a place on a computer: a copy to paste. */
const sharedOn = (
  id: string,
  place: Omit<PlaceCardView, 'share'>,
): PlaceCardView => {
  const link = `https://detour.quebec/fr/lieux/${id}`;
  return {
    ...place,
    share: {
      text: `${place.name}: ${place.highlight}\n${link}`,
      link,
      way: 'copy',
    },
  };
};

/*
 * Real places from places.json, in French, as the card receives them: the
 * Language toolbar switches the card's own words, not the place's text.
 */

const davignonPark = sharedOn('davignon-park', {
  name: 'Parc Davignon',
  category: 'park',
  highlight:
    'Un grand parc municipal, avec une piscine extérieure gratuite l’été.',
  description:
    'Un grand parc au bord de la rivière à Cowansville, avec sentiers et aires de pique-nique.',
  facts: {
    visitLength: 'hour',
    seasons: ['summer'],
    cost: 'free',
    effort: 'easy',
  },
  tips: [
    'Piscine et pataugeoire gratuites de fin juin à mi-août.',
    'Aire de jeux, tables de pique-nique et toilettes.',
  ],
  photos: [
    {
      src: 'places/davignon-park.webp',
      alt: 'Quai et pédalos sur le lac Davignon',
    },
  ],
  directions: onAComputer('45.2075,-72.7385'),
});

const roundTop = sharedOn('round-top', {
  name: 'Sommet Rond',
  category: 'summit',
  highlight: 'Une vraie randonnée de montagne jusqu’au toit des monts Sutton.',
  description:
    "Le plus haut sommet des monts Sutton, à 968 m, au bout d'une belle randonnée en forêt.",
  facts: {
    visitLength: 'halfDay',
    seasons: ['summer', 'fall'],
    cost: 'paid',
    effort: 'hard',
  },
  tips: [
    'Comptez 3 à 4 h pour la boucle par le lac Spruce, en bottes de marche.',
    'Stationnement au bout du chemin Réal.',
    'Fermé pour la fonte des neiges de mi-avril à mi-mai ; très fréquenté les fins de semaine d’automne.',
  ],
  photos: [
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
  ],
  directions: onAComputer('45.0809,-72.5465'),
});

const frelighMill = sharedOn('freligh-mill', {
  name: 'Moulin Freligh',
  category: 'heritageBuilding',
  highlight:
    'Un moulin de pierre au-dessus des rapides, une des plus belles vues du village.',
  description:
    'Un vieux moulin de pierre au-dessus des rapides de la rivière aux Brochets, au cœur du village de Frelighsburg. À admirer depuis le pont.',
  facts: {
    visitLength: 'short',
    seasons: SEASONS,
    cost: 'free',
    effort: 'easy',
  },
  tips: [
    'C’est une maison privée : admirez-la depuis le pont et la rue.',
    'L’intérieur n’ouvre que lors de rares visites guidées.',
  ],
  photos: [
    {
      src: 'places/freligh-mill.webp',
      alt: 'Le moulin Freligh en pierre et en bois, au-dessus des rapides',
    },
  ],
  directions: onAComputer('45.0549,-72.84'),
});

/** No best seasons in places.json. */
const balthazarBridge = sharedOn('balthazar-covered-bridge', {
  name: 'Pont couvert Balthazar',
  category: 'coveredBridge',
  highlight:
    'Un pont couvert rouge au-dessus d’une rivière rocheuse, superbe aux couleurs de l’automne.',
  description:
    'Un long pont couvert rouge de 1932 au-dessus de la rivière Yamaska, à Brigham.',
  facts: { visitLength: 'short', cost: 'free', effort: 'easy' },
  tips: ['Les voitures l’empruntent encore : attention à la circulation.'],
  photos: [
    {
      src: 'places/balthazar-covered-bridge.webp',
      alt: 'Le pont couvert rouge au-dessus de la rivière et de ses rochers, en automne',
    },
  ],
  directions: onAComputer('45.2804,-72.8353'),
});

/** A name on several lines, with the popup's three buttons beside it. */
const orpailleurVineyard = sharedOn('orpailleur-vineyard', {
  name: "Vignoble de l'Orpailleur",
  category: 'vineyard',
  highlight:
    'Un des vignobles pionniers du vin québécois, avec dégustations sur place.',
  description:
    'Un des premiers vignobles du Québec, sur la Route des vins de Brome-Missisquoi.',
  facts: {
    visitLength: 'hour',
    seasons: SEASONS,
    cost: 'paid',
    effort: 'easy',
  },
  tips: [
    'Les dégustations et visites guidées sont payantes.',
    'Le restaurant ouvre de juin à octobre.',
  ],
  photos: [
    {
      src: 'places/orpailleur-vineyard.webp',
      alt: 'Rangs de vigne au-dessus d’une vallée boisée',
    },
  ],
  directions: onAComputer('45.1093,-72.835'),
});

/**
 * Full screen on phones; from `md:` up, the popup the map hosts above the
 * selected pin.
 */
const meta = {
  title: 'Places/Place card',
  component: PlaceCard,
  args: { place: davignonPark },
  // The link to the full page needs a router; it goes nowhere here.
  decorators: [
    applicationConfig({
      providers: [provideRouter([{ path: '**', children: [] }])],
    }),
  ],
  argTypes: {
    closed: { action: 'closed' },
    areaChange: { action: 'areaChange' },
  },
} satisfies Meta<PlaceCard>;

export default meta;
type Story = StoryObj<PlaceCard>;

export const OnePhoto: Story = {};

export const SeveralPhotos: Story = {
  args: { place: roundTop },
};

export const AllYear: Story = {
  args: { place: frelighMill },
};

export const SomeFacts: Story = {
  args: { place: balthazarBridge },
};

export const WithoutFacts: Story = {
  args: { place: { ...davignonPark, facts: {} } },
};

export const WithoutTips: Story = {
  args: { place: { ...davignonPark, tips: [] } },
};

/** An iPhone or iPad: two links side by side. */
export const TwoWaysToGo: Story = {
  args: {
    place: {
      ...roundTop,
      directions: [
        {
          app: 'appleMaps',
          href: 'https://maps.apple.com/?daddr=45.0809,-72.5465',
          newTab: false,
        },
        {
          app: 'googleMaps',
          href: 'https://www.google.com/maps/dir/?api=1&destination=45.0809,-72.5465',
          newTab: false,
        },
      ],
    },
  },
};

/** The popup's link to the place's own page shows from md: up. */
export const WithFullPageLink: Story = {
  args: { fullPage: '/fr/lieux/davignon-park' },
};

/** A name on several lines, with the three buttons beside it. */
export const LongNameWithFullPageLink: Story = {
  args: {
    place: orpailleurVineyard,
    fullPage: '/fr/lieux/orpailleur-vineyard',
  },
};

/** The place's own page: photos beside the text on computers. */
export const FullPage: Story = {
  args: { place: roundTop, full: true },
};
