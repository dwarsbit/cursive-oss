// Who can view a published site, as the Publish dialog sets it: words for a password, the
// invitation that goes with it, and reading a list of people that someone pastes.

import { t, tn } from "@scholarkit/i18n";
import type { SiteReader } from "./server";

/** Some 250 short words that are easy to say, to type and to spell. */
const WORDS = (
  "amber anchor apple april arrow aspen atlas autumn badger bamboo barley basil basket beacon " +
  "berry birch bison blossom border bottle boulder branch breeze bridge bronze brook bucket butter " +
  "button cabin cactus camel candle canoe canvas canyon carbon carpet castle cedar cello center " +
  "chalk chapel cherry chestnut cinema circle citrus cliff clover coast cobalt coffee comet compass " +
  "copper coral corner cotton cricket crystal curtain daisy dancer delta desert diamond dolphin " +
  "dragon eagle early echo ember emerald engine evening falcon feather fern field finch flame flint " +
  "flower forest fossil fountain fox frost galaxy garden garlic garnet gentle ginger glacier globe " +
  "golden granite grape green guitar hammer harbor harvest hazel heather helmet heron hill hollow " +
  "honey horizon hotel husky icicle indigo island ivory jacket jasmine jungle juniper kayak kernel " +
  "kettle kitten ladder lagoon lake lantern laurel lavender leaf lemon lentil library lily linen " +
  "lion lobster lotus lunar magnet mango maple marble market marsh meadow melon mellow mirror mint " +
  "monday morning mosaic mountain museum mustard nectar needle north nutmeg oak oasis ocean olive " +
  "onyx opal orange orbit orchard orchid otter oval oyster paper parrot pasture pastel peach pebble " +
  "pencil pepper piano picnic pigeon pine planet plaza plum pocket polar pond poplar poppy prairie " +
  "pumpkin quartz quiet rabbit radish raven ribbon river robin rocket saddle saffron sailor salmon " +
  "sandal sapphire satin season sesame shadow shell shore silver sketch slate spring sparrow spruce " +
  "square stable station stone summer sunset swallow table tango temple thunder tiger timber topaz " +
  "tulip tunnel valley velvet violet violin walnut water willow window winter yellow"
).split(" ");

/** A number below `limit`, each as likely as the others. */
function draw(limit: number): number {
  const most = Math.floor(65_536 / limit) * limit;
  const [value = 0] = crypto.getRandomValues(new Uint16Array(1));
  return value < most ? value % limit : draw(limit);
}

/** A password to say in class: "amber-harbor-62". */
export function suggestPassword(): string {
  const word = () => WORDS[draw(WORDS.length)]!;
  return `${word()}-${word()}-${10 + draw(90)}`;
}

export const PASSWORD_LEAST = 6;
export const PASSWORD_MOST = 100;

/** What to send to readers of a site with a password. */
export const invitation = (url: string, password: string) =>
  `${url}\n${t("Password: {password}", { password })}`;

export interface PastedReader {
  /** An address, or an ending: "@student.example.edu". */
  email: string;
  name: string;
}

const ADDRESS = /[^\s<>()[\]{}"',;:]*@[^\s<>()[\]{}"',;:]+/g;
const WHOLE =
  /^(?:[^@]+)?@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/;

/**
 * The people in a pasted text, and the lines without an address in them. Takes the columns of a
 * spreadsheet in any order, addresses from a mail program (`Lena Fischer <lena@…>`), several on a
 * line, and a name before an address. An address counts once.
 */
export function readReaders(text: string): {
  readers: PastedReader[];
  unread: string[];
} {
  const readers = new Map<string, PastedReader>();
  const unread: string[] = [];
  const lines = text
    // Addresses copied from a mail program are on one line.
    .replace(/>\s*[,;]\s*/g, ">\n")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  lines.forEach((line, n) => {
    const found = (line.match(ADDRESS) ?? []).map((one) =>
      one
        .toLowerCase()
        .replace(/^mailto:/, "")
        .replace(/\.+$/, ""),
    );
    const good = found.filter((one) => WHOLE.test(one) && one.length <= 254);
    // A first line without an address is the header of the columns.
    if (good.length < found.length || (found.length === 0 && n > 0)) unread.push(line);
    for (const email of good)
      if (!readers.has(email))
        readers.set(email, {
          email,
          name: good.length === 1 && !email.startsWith("@") ? nameIn(line) : "",
        });
  });
  return { readers: [...readers.values()], unread };
}

/** The name on a line with one address: the other cells, without numbers such as a student's. */
const nameIn = (line: string) =>
  line
    .replace(ADDRESS, "\t")
    .split(/[\t,;<>"“”()]+/)
    .map((cell) => cell.trim())
    .filter((cell) => cell && !/\d/.test(cell))
    .join(" ")
    .slice(0, 120);

/** "23 people and 1 ending", with only what there is. */
export function peopleAndEndings(list: Pick<SiteReader, "email">[]): string {
  const endings = list.filter(({ email }) => email.startsWith("@")).length;
  const people = list.length - endings;
  const parts = [
    ...(people > 0 || endings === 0
      ? [tn(people, "{count} person", "{count} people")]
      : []),
    ...(endings > 0 ? [tn(endings, "{count} ending", "{count} endings")] : []),
  ];
  return parts.length === 2
    ? t("{people} and {endings}", { people: parts[0]!, endings: parts[1]! })
    : parts[0]!;
}
