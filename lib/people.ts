import type { Person } from "./types";

export interface PersonInfo {
  name: Person;
  role: "buyer" | "realtor";
  emoji: string;
  /** Tailwind classes for the little avatar dot */
  color: string;
}

export const PEOPLE: PersonInfo[] = [
  { name: "Ryan", role: "buyer", emoji: "🙋‍♂️", color: "bg-sky-500" },
  { name: "Madison", role: "buyer", emoji: "🙋‍♀️", color: "bg-pink-500" },
  { name: "Realtor", role: "realtor", emoji: "🏡", color: "bg-emerald-600" },
];

export const BUYERS: Person[] = ["Ryan", "Madison"];

export const isBuyer = (p: Person | null | undefined) => p === "Ryan" || p === "Madison";

export const personInfo = (p: Person) => PEOPLE.find((x) => x.name === p)!;
