import { Fragment } from 'react';
import { NOVA_PARAM } from '../game/script';
import { ReindeerName } from '../ui/ReindeerName';

const SPLIT = new RegExp(`(\\{${NOVA_PARAM}\\})`);

/**
 * Renders a message template. `{nova}` becomes the lead reindeer's name or its
 * redaction, so past messages update when the name is declassified (T-030).
 */
export function MessageText({ template }: { template: string }) {
  return (
    <>
      {template
        .split(SPLIT)
        .map((part, i) =>
          part === `{${NOVA_PARAM}}` ? (
            <ReindeerName key={i} id="navigation" />
          ) : (
            <Fragment key={i}>{part}</Fragment>
          ),
        )}
    </>
  );
}
