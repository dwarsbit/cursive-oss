/**
 * Cursive's addresses in the browser, on its own host (cursive.scholarkit.app): the list of projects
 * at /projects and one project at /projects/<id>. `base` is where the app is served: "/".
 */
export function webAddresses(base = "/") {
  /** The list of projects. */
  const list = `${base}projects`;

  /** One project. */
  const of = (id: string) => `${list}/${encodeURIComponent(id)}`;

  /** The project in an address, or null: on the list and anywhere else. */
  function idIn(path: string): string | null {
    if (!path.startsWith(`${list}/`)) return null;
    try {
      return (
        decodeURIComponent(path.slice(list.length + 1).split("/")[0] ?? "") || null
      );
    } catch {
      return null;
    }
  }

  /** The address to show in place of this one, or null when it is right: anything else is the list. */
  function better(path: string): string | null {
    return path === list || idIn(path) !== null ? null : list;
  }

  return { list, of, idIn, better };
}
