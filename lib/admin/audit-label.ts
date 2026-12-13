/** Translated name of an audit action ("order.mark_paid"), or the raw action when unknown. */
export function auditLabel(
  t: { has: (key: never) => boolean; (key: never): string },
  action: string,
): string {
  const key = `auditActions.${action}` as never;
  return t.has(key) ? t(key) : action;
}
