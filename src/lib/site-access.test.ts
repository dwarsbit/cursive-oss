import { expect, test } from "vitest";
import {
  invitation,
  peopleAndEndings,
  readReaders,
  suggestPassword,
} from "./site-access";

test("suggests a password of two words and a number, another each time", () => {
  const made = new Set(Array.from({ length: 50 }, suggestPassword));
  for (const password of made) expect(password).toMatch(/^[a-z]+-[a-z]+-[1-9]\d$/);
  expect(made.size).toBeGreaterThan(45);
});

test("reads people as they are written, from a spreadsheet or a mail program", () => {
  expect(
    readReaders(
      [
        "Lena Fischer lena.fischer@example.com",
        "milan@example.org",
        "Sofia Romano, Sofia.Romano@example.net",
        "@staff.example.edu",
        "123456\tEl Amrani\tNoor\tnoor@example.edu",
        "Bo Li <bo@example.edu>; “Cy” <cy@example.edu>",
        "d@example.edu, e@example.edu",
        "milan@example.org",
      ].join("\n"),
    ),
  ).toEqual({
    readers: [
      { email: "lena.fischer@example.com", name: "Lena Fischer" },
      { email: "milan@example.org", name: "" },
      { email: "sofia.romano@example.net", name: "Sofia Romano" },
      { email: "@staff.example.edu", name: "" },
      { email: "noor@example.edu", name: "El Amrani Noor" },
      { email: "bo@example.edu", name: "Bo Li" },
      { email: "cy@example.edu", name: "Cy" },
      { email: "d@example.edu", name: "" },
      { email: "e@example.edu", name: "" },
    ],
    unread: [],
  });
});

test("says which lines have no address it can use, but for the header of the columns", () => {
  expect(
    readReaders("Name\tEmail\nLena\tlena@example.com\nMilan\nsam@example\n@\n"),
  ).toEqual({
    readers: [{ email: "lena@example.com", name: "Lena" }],
    unread: ["Milan", "sam@example", "@"],
  });
});

test("counts people and endings apart", () => {
  const of = (...emails: string[]) =>
    peopleAndEndings(emails.map((email) => ({ email })));
  expect(of()).toBe("0 people");
  expect(of("a@x.org")).toBe("1 person");
  expect(of("@x.org")).toBe("1 ending");
  expect(of("a@x.org", "b@x.org", "@x.org")).toBe("2 people and 1 ending");
});

test("puts the address and the password in the invitation", () => {
  expect(invitation("https://scholark.it/@sam/survey/", "amber-harbor-62")).toBe(
    "https://scholark.it/@sam/survey/\nPassword: amber-harbor-62",
  );
});
