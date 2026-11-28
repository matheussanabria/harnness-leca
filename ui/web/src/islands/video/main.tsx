// Entry of the `video` island, mounted by the shared loader into #videoRoot on /video.
import { createIsland } from "../../shared/island";
import { VideoIsland } from "./VideoIsland";

export const mount = createIsland(VideoIsland);
