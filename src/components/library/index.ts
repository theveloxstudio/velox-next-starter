import type { ComponentType } from "react";

import FixtureNoteDemo from "./fixture-note/demo";
import fixtureNote from "./fixture-note/registry-item.json";

type LibraryEntry = {
  item: { name: string; title: string; description: string };
  Demo: ComponentType;
};

// One entry per component folder. The registry check fails if a folder is missing.
export const library: readonly LibraryEntry[] = [{ item: fixtureNote, Demo: FixtureNoteDemo }];

export const findComponent = (name: string) => library.find(({ item }) => item.name === name);
