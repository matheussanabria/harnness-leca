// Entry of the `canvas-carousel` island, mounted by the legacy loader on `#/canvas-carousel[/<boardId>]`.
// html-to-image is not bundled: features/carousel/exportPng.ts loads it from /js/vendor on the first export.
import { createIsland } from "../../shared/island";
import { CarouselIsland } from "./CarouselIsland";

export const mount = createIsland(CarouselIsland);
