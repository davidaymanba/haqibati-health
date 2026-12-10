import type { Messages } from "next-intl";
import { getMessages } from "next-intl/server";

/**
 * Only the namespaces a client subtree needs. Passing everything to NextIntlClientProvider
 * would ship every string on the site (admin, emails, …) in each page's HTML.
 * Nested providers replace messages, so include "Common" whenever the subtree needs it.
 */
export async function clientMessages<K extends keyof Messages>(
  ...namespaces: K[]
): Promise<Pick<Messages, K>> {
  const all = (await getMessages()) as Messages;
  return Object.fromEntries(namespaces.map((ns) => [ns, all[ns]])) as Pick<Messages, K>;
}
