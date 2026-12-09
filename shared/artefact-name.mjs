// The rules for an Artefact's name, as shown on its tile in the Artefact list: saved trimmed, not
// empty, at most NAME_MAX_LENGTH characters. This is the one place in JS that holds them, used by
// the page and the server. The database repeats them as the last guard (the check on
// artefacts.name in supabase/migrations).
//
// Characters are counted as [...name] does, which is how Postgres counts them too.

export const NAME_MAX_LENGTH = 200;

/**
 * A name as it would be saved, or why it can't be.
 * @param {string} raw  the name as typed
 * @returns {{ name: string } | { error: string }}
 */
export function checkName(raw) {
  const name = raw.trim();
  if (!name) return { error: "A name can't be empty." };
  if ([...name].length > NAME_MAX_LENGTH) return { error: `A name can be at most ${NAME_MAX_LENGTH} characters.` };
  return { name };
}
