import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  inject,
  linkedSignal,
  resource,
  signal,
  viewChild,
  type Signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  NavigationEnd,
  Router,
  RouterLink,
} from '@angular/router';
import { injectActiveLanguage, placePath, segments } from '@detour/shared/i18n';
import { showPageHead, SITE_URL } from '@detour/shared/page-head';
import { Theme } from '@detour/shared/theme';
import { GetPlace, ListPlaces } from '@detour/website/places/application';
import {
  CARRIED_UNLOCKED_AREAS,
  CARRIED_UNLOCKED_BORDERS,
  injectUnlockedAreasText,
  MAP_VIEW_STATE,
  OFFERS_SUGGESTIONS,
} from '@detour/website/places/data-access';
import {
  areaMapOf,
  comingSoonNames,
  unlockedAreas,
  areasOnTheMap,
  directionLinksTo,
  enoughToSearch,
  matchedLetters,
  familyOf,
  familyShown,
  hiddenOneByOne,
  inLocale,
  isShown,
  kindOfArea,
  kindsOnTheMap,
  NOTHING_HIDDEN,
  sharedTextOf,
  shareWayOn,
  suggestPlaces,
  toggleCategory,
  toggleFamily,
  type Category,
  type CategoryFamily,
  type DeviceSystem,
  type HiddenCategories,
  type Place,
} from '@detour/website/places/domain';
import { PlacesMap } from '@detour/website/places/ui-web';
import {
  PlaceCard,
  type PlaceCardView,
} from '@detour/website/places/ui-web/place-card';
import {
  PlaceFilters,
  type FilterKindView,
} from '@detour/website/places/ui-web/place-filters';
import { PlaceSearch } from '@detour/website/places/ui-web/place-search';
import { injectVisitorPosition } from '@detour/website/places/ui-web/position';
import { TranslocoPipe } from '@jsverse/transloco';
import { filter, map } from 'rxjs';
import { deviceSystemOf } from './device-system';
import { placeLinkTo } from './place-link';
// Types only: a value import would load Leaflet on the server.
import type {
  AreaLabel,
  MapView,
  PlacePin,
  ScreenArea,
} from '@detour/website/places/ui-web';

/** A short line at the bottom of the map, with nothing to tap. */
const BOTTOM_NOTE =
  'pointer-events-none absolute inset-x-4 bottom-10 z-5 mx-auto w-fit rounded-full bg-surface-raised px-4 py-2 text-center text-body-sm text-ink-muted shadow-md';

/**
 * The map with a pin per place; the popup of the picked one on computers;
 * and a place's own page over the map when the address names one.
 */
@Component({
  imports: [
    PlacesMap,
    PlaceCard,
    PlaceFilters,
    PlaceSearch,
    RouterLink,
    TranslocoPipe,
  ],
  selector: 'dt-places-map-page',
  host: { class: 'relative flex min-h-0 flex-1 flex-col' },
  // The hint floats over the bottom of the map, clear of the credits, and
  // under a place card (z-10); while anything is hidden, the count takes its
  // place, and so does a notice when the places could not be read, with a
  // button to ask for them again. The search bar and the filters sit outside
  // the map's @defer block too, and like the hint leave a place's own page,
  // which they would float over on computers. Deferred: Leaflet needs a browser, so
  // prerendered pages hold a placeholder of the same size and the map loads
  // on the visitor's device. A place's own page is not: prerendering writes
  // it into the HTML, for crawlers and link previews.
  template: `@if (!openPlace()) {
      @if (placesUnavailable()) {
        <div
          role="status"
          class="no-page-zoom absolute inset-x-4 bottom-10 z-5 mx-auto flex min-h-11 w-fit items-center gap-2 rounded-full bg-surface-raised py-1 pr-1 pl-4 text-body-sm text-ink-muted shadow-md"
        >
          <p>{{ 'map.placesUnavailable' | transloco }}</p>
          <button
            type="button"
            (click)="loadPlacesAgain()"
            class="h-9 shrink-0 rounded-full bg-primary px-3 text-label text-on-primary uppercase hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {{ 'map.retry' | transloco }}
          </button>
        </div>
      } @else if (shownCount() !== totalCount()) {
        <div
          role="status"
          class="no-page-zoom absolute inset-x-4 bottom-10 z-5 mx-auto flex h-11 w-fit items-center gap-2 rounded-full bg-surface-raised pr-1 pl-4 text-body-sm text-ink-muted shadow-md"
        >
          <p>
            @if (shownCount(); as shown) {
              {{
                'map.count.' + (shown === 1 ? 'one' : 'other')
                  | transloco: { shown, total: totalCount() }
              }}
            } @else {
              {{ 'map.nothingShown' | transloco }}
            }
          </p>
          <button
            type="button"
            (click)="showAll()"
            class="h-9 shrink-0 rounded-full px-3 text-label uppercase focus-visible:outline-2 focus-visible:outline-primary"
            [class]="
              shownCount()
                ? 'bg-primary-soft text-primary hover:text-primary-strong'
                : 'bg-primary text-on-primary hover:bg-primary-strong'
            "
          >
            {{ 'filters.showAll' | transloco }}
          </button>
        </div>
      } @else if (positionUnavailable()) {
        <p role="status" [class]="bottomNote">
          {{ 'map.position.unavailable' | transloco }}
        </p>
      } @else {
        <p [class]="bottomNote">
          {{ 'map.hint' | transloco }}
        </p>
      }
    }
    @if (!openPlace()) {
      @if (offersSuggestions()) {
        <!-- Above the hint on phones, beside it from md:, over the credits. -->
        <a
          [routerLink]="suggestPath()"
          [state]="suggestState()"
          class="no-page-zoom absolute right-4 bottom-22 z-5 flex h-11 items-center gap-2 rounded-full bg-primary pr-4 pl-3 text-label text-on-primary shadow-md hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:right-6 md:bottom-10"
        >
          <svg
            viewBox="0 0 24 24"
            class="size-5"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
          {{ 'map.suggest' | transloco }}
        </a>
      }
      <dt-place-search
        [text]="searchText()"
        (textChange)="search($event)"
        [suggestions]="suggestions()"
        (picked)="pick($event)"
      />
    }
    @if (filterKinds().length && !openPlace()) {
      <dt-place-filters
        #filters
        [kinds]="filterKinds()"
        [hiddenOneByOne]="hiddenOneByOne()"
        [shownCount]="shownCount()"
        (familyToggled)="hideOrShowFamily($event)"
        (categoryToggled)="hideOrShowCategory($event)"
        (showAll)="showAll()"
      />
    }
    @defer (on immediate) {
      <dt-places-map
        class="min-h-0 flex-1"
        [pins]="pins()"
        [areas]="areas()"
        [comingSoonNames]="comingSoonNames()"
        [unlockedText]="unlockedText()"
        [unlockedBorders]="unlockedBorders"
        [selectedId]="selectedId()"
        [cardArea]="mapCover()"
        [colorScheme]="colorScheme()"
        [position]="position()"
        [locating]="locating()"
        [locatable]="!openPlace()"
        (pinSelected)="pick($event)"
        (positionAsked)="findPosition()"
        (mapClicked)="placeCard()?.close()"
        (viewChange)="mapView.set($event)"
      >
        <ng-container mapControl>
          @if (!openPlace()) {
            <a
              [routerLink]="guidePath()"
              [attr.aria-label]="'preview.link' | transloco"
              [title]="'preview.link' | transloco"
              class="flex size-11 items-center justify-center rounded-full bg-surface-raised text-primary shadow-md hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span class="ai-guide-mark size-6" aria-hidden="true"></span>
            </a>
          }
        </ng-container>
        @if (card(); as place) {
          <dt-place-card
            #placeCard
            [place]="place"
            [fullPage]="pagePath(place.id)"
            (areaChange)="cardArea.set($event)"
            (closed)="selectedId.set(null)"
          />
        }
      </dt-places-map>
    } @placeholder {
      <div class="min-h-0 flex-1"></div>
    }
    @if (page(); as place) {
      <dt-place-card
        full
        [place]="place"
        (areaChange)="pageArea.set($event)"
        (closed)="closePage()"
      />
    }`,
})
export class PlacesMapPage {
  private readonly listPlaces = inject(ListPlaces);
  private readonly getPlace = inject(GetPlace);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly language = injectActiveLanguage();
  private readonly wide = injectWideScreen();
  private readonly system = injectDeviceSystem();
  private readonly hasShareMenu = injectShareMenu();
  private readonly siteUrl = inject(SITE_URL);
  protected readonly colorScheme = inject(Theme).scheme;
  protected readonly bottomNote = BOTTOM_NOTE;
  /** Whether the site takes suggestions: the build says. */
  protected readonly offersSuggestions = inject(OFFERS_SUGGESTIONS);
  /** Where the map looks, once it has moved: the suggestion page starts there. */
  protected readonly mapView = signal<MapView | null>(null);
  protected readonly guidePath = computed(
    () => `/${this.language()}/${segments.preview[this.language()]}`,
  );
  protected readonly suggestPath = computed(
    () => `/${this.language()}/${segments.suggest[this.language()]}`,
  );
  protected readonly suggestState = computed(() => {
    const view = this.mapView();
    return view ? { [MAP_VIEW_STATE]: view } : {};
  });
  private readonly places = resource({
    loader: () => this.listPlaces.execute(),
  });

  /**
   * The unlocked areas as the page arrived with them, from the last
   * publish; else, on the server or the development server, from the
   * places (docs/unlocking-areas.md, rules 1 and 7).
   */
  private readonly carriedUnlockedAreas = inject(CARRIED_UNLOCKED_AREAS);
  /** The light borders of those areas, for the map to outline. */
  protected readonly unlockedBorders = inject(CARRIED_UNLOCKED_BORDERS);
  private readonly areaMap = computed(() =>
    areaMapOf(this.carriedUnlockedAreas ?? unlockedAreas(this.allPlaces())),
  );
  /** The unlocked areas, as the map's name and description give them. */
  protected readonly unlockedText = injectUnlockedAreasText(
    () => this.areaMap().unlocked,
  );
  /** The areas around the region, labelled by their kind. */
  protected readonly areas = computed<AreaLabel[]>(() =>
    areasOnTheMap.flatMap((area) => {
      const kind = kindOfArea(area, this.areaMap());
      const { latitude, longitude } = area.labelPoint;
      return kind ? [{ name: area.name, kind, latitude, longitude }] : [];
    }),
  );
  protected readonly comingSoonNames = computed(() =>
    comingSoonNames(areasOnTheMap, this.areaMap()),
  );

  /** The place whose own page the address names. */
  protected readonly openPlace = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.placeOfTheAddress()),
    ),
    { initialValue: this.placeOfTheAddress() },
  );
  /** The picked pin: the open page's place, or the popup's on computers. */
  protected readonly selectedId = linkedSignal(
    () => this.openPlace()?.id ?? null,
  );
  /** Where the visitor is, once they asked: for as long as the page lives. */
  private readonly visitorPosition = injectVisitorPosition();
  protected readonly position = this.visitorPosition.position;
  protected readonly locating = this.visitorPosition.locating;
  protected readonly positionUnavailable = this.visitorPosition.unavailable;
  protected readonly cardArea = signal<ScreenArea | null>(null);
  protected readonly pageArea = signal<ScreenArea | null>(null);
  /** Shown while a place is picked; eases out like its close button. */
  protected readonly placeCard = viewChild<PlaceCard>('placeCard');
  private readonly selectedPlace = resource({
    params: () => this.selectedId() ?? undefined,
    loader: ({ params: id }) => this.getPlace.execute(id),
  });

  private readonly allPlaces = computed<readonly Place[]>(() =>
    this.places.hasValue() ? this.places.value() : [],
  );
  /**
   * The places could not be read: a phone with no network, most often. Still
   * so while they are asked for again, which only the notice's button does,
   * so the notice and its button stay until the places come.
   */
  protected readonly placesUnavailable = computed(() => {
    const status = this.places.status();
    return status === 'error' || status === 'reloading';
  });

  /** What the visitor has hidden, for as long as the page lives. */
  private readonly hidden = signal<HiddenCategories>(NOTHING_HIDDEN);
  private readonly kinds = computed(() => kindsOnTheMap(this.allPlaces()));
  protected readonly filterKinds = computed<FilterKindView[]>(() => {
    const hidden = this.hidden();
    return this.kinds().map((kind) => ({
      family: kind.family,
      shown: familyShown(kind, hidden),
      categories: kind.categories.map((category) => ({
        category,
        shown: !hidden.has(category),
      })),
    }));
  });
  protected readonly hiddenOneByOne = computed(() =>
    hiddenOneByOne(this.kinds(), this.hidden()),
  );
  private readonly shownPlaces = computed(() =>
    this.allPlaces().filter((place) => isShown(place, this.hidden())),
  );
  protected readonly shownCount = computed(() => this.shownPlaces().length);
  protected readonly totalCount = computed(() => this.allPlaces().length);

  /** What the search bar holds, for as long as the page lives. */
  protected readonly searchText = signal('');
  /** Their list would cover the suggestions, so it closes on a search. */
  private readonly filters = viewChild<PlaceFilters>('filters');
  /**
   * Every place whose name matches it, hidden kinds included; none at all
   * while there is nothing to look for or in: too little typed, or places
   * that have not come or could not be read.
   */
  protected readonly suggestions = computed(() => {
    const typed = this.searchText();
    return enoughToSearch(typed) && this.places.hasValue()
      ? suggestPlaces(this.places.value(), typed, this.language()).map(
          (suggestion) => {
            const match = matchedLetters(suggestion.name, typed);
            return { ...suggestion, ...(match && { match }) };
          },
        )
      : undefined;
  });

  /** The places that show, and the picked one even when its kind is hidden. */
  protected readonly pins = computed<PlacePin[]>(() => {
    const picked = this.selectedId();
    return this.allPlaces()
      .filter((place) => place.id === picked || isShown(place, this.hidden()))
      .map(({ id, coordinates, name, category }) => ({
        id,
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        title: inLocale(name, this.language()),
        ...(category && { family: familyOf(category) }),
      }));
  });

  /** The popup, while no page covers the map. */
  protected readonly card = this.shown(
    computed(() => {
      const place = this.selectedPlace.hasValue()
        ? this.selectedPlace.value()
        : undefined;
      return place && !this.openPlace() ? place : undefined;
    }),
  );

  protected readonly page = this.shown(this.openPlace);

  /**
   * What covers the map, for it to frame the picked pin: the popup, or on a
   * phone the page, so its pin waits in the middle of the map behind it.
   */
  protected readonly mapCover = computed(() => {
    if (this.openPlace()) return this.wide() ? null : this.pageArea();
    return this.card() ? this.cardArea() : null;
  });

  constructor() {
    showPageHead(() => {
      const page = this.page();
      return (
        page && {
          title: page.name,
          description: page.highlight,
          image: page.photos[0].src,
        }
      );
    });
  }

  /** The bar's new text: typed, picked or cleared. */
  protected search(text: string): void {
    this.searchText.set(text);
    this.filters()?.putAway();
  }

  protected hideOrShowFamily(family: CategoryFamily): void {
    const kind = this.kinds().find((each) => each.family === family);
    if (kind) this.hidden.update((hidden) => toggleFamily(kind, hidden));
  }

  protected hideOrShowCategory(category: Category): void {
    this.hidden.update((hidden) => toggleCategory(category, hidden));
  }

  protected showAll(): void {
    this.hidden.set(NOTHING_HIDDEN);
  }

  /** Asks the browser where the visitor is, once per tap. */
  protected findPosition(): void {
    this.visitorPosition.find();
  }

  protected loadPlacesAgain(): void {
    this.places.reload();
  }

  /** The address of a place's own page, in the language of the page. */
  protected pagePath(id: string): string {
    return placePath(id, this.language());
  }

  /** A popup over the pin on computers; the place's own page on phones. */
  protected pick(id: string): void {
    if (this.wide()) this.selectedId.set(id);
    else void this.router.navigateByUrl(this.pagePath(id));
  }

  /** Back to the map, with no place open. */
  protected closePage(): void {
    void this.router.navigateByUrl(`/${this.language()}`);
  }

  private placeOfTheAddress(): Place | undefined {
    // The child route itself is not attached yet while the page is built.
    return this.route.snapshot.firstChild?.data['place'];
  }

  /**
   * What the card shows of a place. The text is worked out apart from the
   * links: when the links change to the device's, the photos stay the same
   * array, so the carousel stays on the photo the visitor swiped to.
   */
  private shown(
    place: Signal<Place | undefined>,
  ): Signal<(PlaceCardView & { id: string }) | undefined> {
    const text = computed(() => {
      const shown = place();
      return shown && this.text(shown);
    });
    return computed(() => {
      const shown = place();
      const words = text();
      return (
        shown &&
        words && {
          ...words,
          directions: directionLinksTo(shown, this.system()),
          share: this.sharing(shown),
        }
      );
    });
  }

  /** The place's clean address in the language now showing, and its text. */
  private sharing(place: Place): PlaceCardView['share'] {
    const language = this.language();
    const link = placeLinkTo(this.siteUrl, place.id, language);
    return {
      text: sharedTextOf(place, language, link),
      link,
      way: shareWayOn(this.system(), this.hasShareMenu()),
    };
  }

  private text(place: Place): Omit<PlaceCardView, 'directions' | 'share'> & {
    id: string;
  } {
    const language = this.language();
    return {
      id: place.id,
      name: inLocale(place.name, language),
      highlight: inLocale(place.highlight, language),
      description: inLocale(place.description, language),
      ...(place.category && { category: place.category }),
      facts: place.facts,
      tips: place.tips.map((tip) => inLocale(tip, language)),
      photos: place.photos.map(({ src, alt }) => ({
        src,
        alt: inLocale(alt, language),
      })),
    };
  }
}

/**
 * The system of the visitor's device. Not recognised until the page is alive,
 * so the browser's first render matches the prerendered HTML, which has no
 * device and holds the Google Maps link.
 */
function injectDeviceSystem(): Signal<DeviceSystem> {
  const device = inject(DOCUMENT).defaultView?.navigator;
  const system = signal<DeviceSystem>('other');
  afterNextRender(() => {
    if (device) system.set(deviceSystemOf(device));
  });
  return system.asReadonly();
}

/**
 * Whether the browser has a share menu. Not known until the page is alive:
 * the prerendered HTML has no device, so its share button copies.
 */
function injectShareMenu(): Signal<boolean> {
  const device = inject(DOCUMENT).defaultView?.navigator;
  const hasShareMenu = signal(false);
  afterNextRender(() => hasShareMenu.set(typeof device?.share === 'function'));
  return hasShareMenu.asReadonly();
}

/** Whether the screen is md: wide or more; never on the server. */
function injectWideScreen(): Signal<boolean> {
  const media =
    inject(DOCUMENT).defaultView?.matchMedia?.('(min-width: 48rem)');
  const wide = signal(media?.matches ?? false);
  if (media) {
    const follow = () => wide.set(media.matches);
    media.addEventListener('change', follow);
    inject(DestroyRef).onDestroy(() =>
      media.removeEventListener('change', follow),
    );
  }
  return wide.asReadonly();
}
