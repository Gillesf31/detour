/** A notification, as Directus's `/notifications` takes it. */
export interface PublishFailureNotice {
  readonly subject: string;
  readonly message: string;
  /** Set with `item` when a place is named: the notification links to it. */
  readonly collection?: 'places';
  readonly item?: string;
}

/**
 * What to tell whoever saved a place when the publish it started failed,
 * from what the pull and the render printed. Every rule a place breaks and
 * every photo that cannot be read is reported as `Place <id>: <why>`
 * (DirectusPlaceRepository, takePlaceSnapshot): the notice then names the
 * place. The About pull (about-adapters-directus) reports a missing
 * language as `About page: <why>` (docs/about-page-plan.md, rule 4): the
 * notice then says where to write it. The reason stays as the code gives it,
 * in English.
 */
export function noticeFor(log: string, runUrl: string): PublishFailureNotice {
  const subject =
    'Le site n’a pas été mis à jour · The website was not updated';
  const [, aboutReason] = /^Error: About page: (.+)$/m.exec(log) ?? [];
  if (aboutReason) {
    return {
      subject,
      message: [
        `La page À propos empêche la mise à jour du site. La raison, en anglais : ${aboutReason}. Complétez-la dans « About », puis enregistrez : le site se mettra à jour.`,
        `The About page is stopping the website from updating: ${aboutReason}. Complete it in “About”, then save it: the website will update.`,
      ].join('\n\n'),
    };
  }
  const [, place, reason] = /^Error: Place (.+?): (.+)$/m.exec(log) ?? [];
  if (!place) {
    return {
      subject,
      message: [
        `Votre modification est enregistrée, mais le site n’a pas pu être mis à jour. Détails, pour la personne qui s’occupe du site : ${runUrl}`,
        `Your change is saved, but the website could not be updated. Details, for whoever looks after the website: ${runUrl}`,
      ].join('\n\n'),
    };
  }
  return {
    subject,
    message: [
      `Le lieu « ${place} » empêche la mise à jour du site. La raison, en anglais : ${reason}. Corrigez-le, puis enregistrez-le : le site se mettra à jour.`,
      `The place “${place}” is stopping the website from updating: ${reason}. Fix it, then save it: the website will update.`,
    ].join('\n\n'),
    collection: 'places',
    item: place,
  };
}

export interface PublishFailureReport {
  /** Address of the Directus instance. */
  readonly url: string;
  /** Token of a Directus user allowed to add notifications. */
  readonly token: string;
  /** Id of the Directus user to tell: whoever saved the place. */
  readonly recipient: string;
  readonly log: string;
  readonly runUrl: string;
  readonly fetch?: typeof fetch;
}

/** Sends the notice of a failed publish to a Directus user's inbox. */
export async function reportFailure({
  url,
  token,
  recipient,
  log,
  runUrl,
  fetch = globalThis.fetch,
}: PublishFailureReport): Promise<void> {
  const response = await fetch(`${url.replace(/\/+$/, '')}/notifications`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ recipient, ...noticeFor(log, runUrl) }),
  });
  if (!response.ok) {
    throw new Error(`Directus answered ${response.status} to the notice`);
  }
}
