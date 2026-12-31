import {
  createSuggestion,
  type Suggestion,
  type SuggestionData,
} from '@detour/website/suggestions/domain';
import type { HumanCheck } from './human-check';
import {
  ReceiveSuggestion,
  type ReceiveSuggestionPorts,
} from './receive-suggestion';
import type { SuggestionLog } from './suggestion-log';
import type { SuggestionStore } from './suggestion-store';

const beach: SuggestionData = {
  coordinates: { latitude: 45.2262, longitude: -72.5171 },
  name: 'Plage Douglass',
  highlight: 'Du sable fin au bout du lac Brome.',
  locale: 'fr',
};

const visitor = '203.0.113.7';
const token = 'a-human-token';
const unreachable = new Error('Out of reach');
const now = new Date('2026-07-01T12:00:00Z');

function hoursAgo(hours: number): Date {
  return new Date(now.getTime() - hours * 60 * 60 * 1000);
}

function storeKeeping(saved: Suggestion[]): SuggestionStore {
  return {
    save: async (suggestion) => {
      saved.push(suggestion);
    },
  };
}

/** Accepts only `token`, from `visitor`. */
const humanCheck: HumanCheck = {
  accepts: async (given, from) => given === token && from === visitor,
};

/** Says yes to every token, keeping the ones it is asked about. */
function humanCheckRecording(asked: string[]): HumanCheck {
  return {
    accepts: async (given) => {
      asked.push(given);
      return true;
    },
  };
}

/** Like `humanCheck`, a moment later. */
const slowHumanCheck: HumanCheck = {
  accepts: (given, from) =>
    new Promise((resolve) =>
      setTimeout(() => resolve(given === token && from === visitor), 1),
    ),
};

/** A log counting `sends` (who sent, when), as they change. */
function logCounting(sends: [string, Date][]): SuggestionLog {
  return {
    reserve: async (who, at) => {
      const before = sends
        .filter(([sender]) => sender === who)
        .map(([, time]) => time);
      sends.push([who, at]);
      return before;
    },
    release: async (who, at) => {
      sends.splice(
        sends.findIndex(([sender, time]) => sender === who && time === at),
        1,
      );
    },
  };
}

function sentByVisitor(...hours: number[]): [string, Date][] {
  return hours.map((ago) => [visitor, hoursAgo(ago)]);
}

function portsWith(
  ports: Partial<ReceiveSuggestionPorts>,
): ReceiveSuggestionPorts {
  return {
    store: storeKeeping([]),
    verifyContributor: async () => null,
    humanCheck,
    log: logCounting([]),
    now: () => now,
    ...ports,
  };
}

function receiverKeeping(saved: Suggestion[]): ReceiveSuggestion {
  return new ReceiveSuggestion(portsWith({ store: storeKeeping(saved) }));
}

describe('ReceiveSuggestion', () => {
  it('links only the new suggestion to the account verified by the server', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const verifyContributor = vi.fn().mockResolvedValue('account-id');
    const receive = new ReceiveSuggestion(
      portsWith({ store: { save }, verifyContributor }),
    );
    await receive.execute({ suggestion: beach, token, visitor });
    expect(verifyContributor).not.toHaveBeenCalled();
    const park = { ...beach, name: 'Parc de la Yamaska' };
    const outcome = await receive.execute({
      suggestion: park,
      token,
      visitor,
      accessToken: 'proof',
    });
    expect(outcome).toEqual({ kind: 'linked' });
    expect(verifyContributor).toHaveBeenCalledExactlyOnceWith('proof');
    expect(save.mock.calls).toEqual([
      [createSuggestion(beach)],
      [createSuggestion(park), 'account-id'],
    ]);
  });

  it('never falls back to anonymous or consumes a slot when verification fails', async () => {
    const sends = sentByVisitor(1, 2, 3, 4);
    const saved: Suggestion[] = [];
    const receive = new ReceiveSuggestion(
      portsWith({
        store: storeKeeping(saved),
        log: logCounting(sends),
        verifyContributor: async () => null,
      }),
    );
    const request = { suggestion: beach, token, visitor };
    expect(
      await receive.execute({ ...request, accessToken: 'expired' }),
    ).toEqual({ kind: 'signInRequired' });
    expect(saved).toEqual([]);
    expect(await receive.execute(request)).toEqual({ kind: 'saved' });
  });

  it('shares the existing limit and human check across linked and anonymous sends', async () => {
    const verifyContributor = vi.fn().mockResolvedValue('account-id');
    const receive = new ReceiveSuggestion(
      portsWith({
        verifyContributor,
        log: logCounting(sentByVisitor(1, 2, 3)),
      }),
    );
    const request = { suggestion: beach, token, visitor };
    const linked = { ...request, accessToken: 'proof' };
    expect(await receive.execute({ ...linked, token: 'bad' })).toEqual({
      kind: 'notHuman',
    });
    expect(await receive.execute(linked)).toEqual({ kind: 'linked' });
    expect(await receive.execute(request)).toEqual({ kind: 'saved' });
    expect(await receive.execute(linked)).toEqual({ kind: 'tooMany' });
    expect(await receive.execute(request)).toEqual({ kind: 'tooMany' });
    expect(verifyContributor).toHaveBeenCalledOnce();
  });

  it('turns down data the rule turns down, says why, saves nothing and asks the human check nothing', async () => {
    const saved: Suggestion[] = [];
    const asked: string[] = [];
    const receive = new ReceiveSuggestion(
      portsWith({
        store: storeKeeping(saved),
        humanCheck: humanCheckRecording(asked),
      }),
    );

    const outcome = await receive.execute({
      suggestion: { ...beach, name: '  ' },
      token,
      visitor,
    });

    expect(outcome).toEqual({
      kind: 'turnedDown',
      reason: 'A suggestion needs a name',
    });
    expect(saved).toEqual([]);
    expect(asked).toEqual([]);
  });

  it('saves the suggestion as the rule made it', async () => {
    const saved: Suggestion[] = [];
    const receive = receiverKeeping(saved);
    const written = { ...beach, name: ' Plage Douglass  ', details: '  ' };

    const outcome = await receive.execute({
      suggestion: written,
      token,
      visitor,
    });

    expect(outcome).toEqual({ kind: 'saved' });
    expect(saved).toStrictEqual([createSuggestion(written)]);
  });

  it('turns away a token the human check does not accept, and saves nothing', async () => {
    const saved: Suggestion[] = [];
    const receive = receiverKeeping(saved);

    const outcome = await receive.execute({
      suggestion: beach,
      token: 'a-robot-token',
      visitor,
    });

    expect(outcome).toEqual({ kind: 'notHuman' });
    expect(saved).toEqual([]);
  });

  it.each<{
    port: string;
    ports: Partial<ReceiveSuggestionPorts>;
    sentToken?: string;
  }>([
    {
      port: 'the human check',
      ports: { humanCheck: { accepts: () => Promise.reject(unreachable) } },
    },
    {
      port: 'the store',
      ports: { store: { save: () => Promise.reject(unreachable) } },
    },
    {
      port: 'the log, to count the send',
      ports: {
        log: {
          reserve: () => Promise.reject(unreachable),
          release: async () => undefined,
        },
      },
    },
    {
      port: 'the log, to stop counting a send it turned away',
      ports: {
        log: {
          reserve: async () => [],
          release: () => Promise.reject(unreachable),
        },
      },
      sentToken: 'a-robot-token',
    },
  ])(
    'lets the caller know when $port cannot be reached',
    async ({ ports, sentToken = token }) => {
      const receive = new ReceiveSuggestion(portsWith(ports));

      await expect(
        receive.execute({ suggestion: beach, token: sentToken, visitor }),
      ).rejects.toBe(unreachable);
    },
  );

  it('turns away a visitor who sent 5 suggestions in the last 24 hours, before anything else', async () => {
    const saved: Suggestion[] = [];
    const asked: string[] = [];
    const receive = new ReceiveSuggestion(
      portsWith({
        store: storeKeeping(saved),
        humanCheck: humanCheckRecording(asked),
        log: logCounting(sentByVisitor(1, 2, 3, 4, 23)),
      }),
    );

    const outcome = await receive.execute({
      suggestion: { ...beach, name: '  ' },
      token,
      visitor,
    });

    expect(outcome).toEqual({ kind: 'tooMany' });
    expect(asked).toEqual([]);
    expect(saved).toEqual([]);
  });

  it("counts towards the visitor's 5 only the suggestions it saved", async () => {
    const sends: [string, Date][] = [];
    const receive = new ReceiveSuggestion(
      portsWith({ log: logCounting(sends) }),
    );

    await receive.execute({
      suggestion: { ...beach, name: '  ' },
      token,
      visitor,
    });
    await receive.execute({
      suggestion: beach,
      token: 'a-robot-token',
      visitor,
    });
    await receive.execute({ suggestion: beach, token, visitor });

    expect(sends).toEqual([[visitor, now]]);
  });

  it("lets only one of a visitor's sends made at the same time past the cap", async () => {
    const sends = sentByVisitor(1, 2, 3, 4);
    const receive = new ReceiveSuggestion(
      portsWith({ log: logCounting(sends), humanCheck: slowHumanCheck }),
    );

    const outcomes = await Promise.all(
      [1, 2].map(() => receive.execute({ suggestion: beach, token, visitor })),
    );

    expect(outcomes.map(({ kind }) => kind).sort()).toEqual([
      'saved',
      'tooMany',
    ]);
    // The one turned away stops counting, or each try past the cap would
    // stretch the wait.
    expect(sends).toHaveLength(5);
  });

  it('stops counting a send when a port fails', async () => {
    const sends: [string, Date][] = [];
    const receive = new ReceiveSuggestion(
      portsWith({
        log: logCounting(sends),
        store: { save: () => Promise.reject(unreachable) },
      }),
    );

    await expect(
      receive.execute({ suggestion: beach, token, visitor }),
    ).rejects.toBe(unreachable);
    expect(sends).toEqual([]);
  });
});
