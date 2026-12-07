// Entry of the `negocios` island (EP-38.08), mounted into #negociosRoot on /negocios.
import { createIsland } from "../../shared/island";
import { NegociosIsland } from "./NegociosIsland";

export const mount = createIsland(NegociosIsland);
