import type { Page } from '@playwright/test';
import { deflateSync } from 'node:zlib';

export interface Tile {
  z: number;
  x: number;
  y: number;
}

/** The tiles the map asked for, so tests never hit the real tile servers. */
export interface MapTiles {
  /** OpenFreeMap's vector tiles: roads, woods, water and names. */
  vector: Tile[];
  /** Elevation tiles, for the shading of the hills. */
  terrain: Tile[];
}

// The smallest stand-in for OpenFreeMap's Liberty style that still asks for
// vector tiles. The site adds the terrain itself.
const libertyStandIn = {
  version: 8,
  sources: {
    openmaptiles: {
      type: 'vector',
      url: 'https://tiles.openfreemap.org/planet',
    },
  },
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': '#ffffff' },
    },
    {
      id: 'water',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'water',
    },
  ],
};

const planetStandIn = {
  tilejson: '3.0.0',
  tiles: ['https://tiles.openfreemap.org/planet/stand-in/{z}/{x}/{y}.pbf'],
  minzoom: 0,
  maxzoom: 14,
};

/** A 256×256 PNG of flat land at sea level, in the Terrarium encoding. */
function flatTerrainTile(): Buffer {
  const size = 256;
  const crc32 = (bytes: Buffer) => {
    let crc = ~0;
    for (const byte of bytes) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) {
        crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
      }
    }
    return ~crc >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const typed = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(typed));
    return Buffer.concat([length, typed, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bits per channel
  header[9] = 2; // RGB
  // Terrarium: height = red * 256 + green + blue / 256 - 32768, so 0 m is 128, 0, 0.
  const row = Buffer.concat([
    Buffer.from([0]),
    Buffer.from(Array.from({ length: size }, () => [128, 0, 0]).flat()),
  ]);
  const pixels = Buffer.concat(Array.from({ length: size }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(pixels)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function tileOf(url: string): Tile {
  const [z, x, y] = new URL(url).pathname
    .replace(/\.\w+$/, '')
    .split('/')
    .slice(-3)
    .map(Number);
  return { z, x, y };
}

export async function recordMapTiles(page: Page): Promise<MapTiles> {
  const tiles: MapTiles = { vector: [], terrain: [] };
  const terrainTile = flatTerrainTile();
  // MapLibre fetches vector tiles in a web worker, which only the browser
  // context's routes see.
  const context = page.context();

  await context.route('https://tiles.openfreemap.org/styles/liberty', (route) =>
    route.fulfill({ json: libertyStandIn }),
  );
  await context.route('https://tiles.openfreemap.org/planet', (route) =>
    route.fulfill({ json: planetStandIn }),
  );
  await context.route(
    'https://tiles.openfreemap.org/planet/stand-in/**',
    (route) => {
      tiles.vector.push(tileOf(route.request().url()));
      // An empty vector tile: nothing drawn, but a valid answer.
      return route.fulfill({
        contentType: 'application/x-protobuf',
        body: Buffer.alloc(0),
      });
    },
  );
  await context.route(
    'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/**',
    (route) => {
      tiles.terrain.push(tileOf(route.request().url()));
      return route.fulfill({ contentType: 'image/png', body: terrainTile });
    },
  );
  return tiles;
}
