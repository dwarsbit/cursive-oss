/** The formula field someone was in last, for the buttons that put a sign in it. */
interface Field {
  element: HTMLInputElement;
  insert: (text: string) => void;
}

let last: Field | null = null;

export const enterField = (field: Field) => {
  last = field;
};

/** Puts a sign where the caret is or was. False when there is no field to put it in. */
export function insertSign(sign: string): boolean {
  if (!last?.element.isConnected) return false;
  last.insert(sign);
  return true;
}
