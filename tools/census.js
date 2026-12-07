#!/usr/bin/env node
// Fetches the IBGE Census 2022 sector file of one state for the location engine (EP-38.12).
//   node tools/census.js fetch RS     downloads about 55 MB to ~/.harness/census (or HARNESS_CENSUS_DIR)
//   node tools/census.js list         shows the states already there
const { downloadUf, listCensusFiles, censusDir } = require("../ui/server/services/business/census/files");

async function main() {
  const [cmd, uf] = process.argv.slice(2);
  if (cmd === "list") {
    const files = listCensusFiles();
    console.log(files.length ? files.map((f) => f.uf).join(" ") : `Nenhum estado em ${censusDir()}`);
    return;
  }
  if (cmd === "fetch" && uf) {
    console.log(`Baixando ${uf.toUpperCase()} do IBGE (pode levar alguns minutos)...`);
    console.log("Pronto:", await downloadUf(uf));
    return;
  }
  console.log("Uso: node tools/census.js fetch <UF> | list");
  process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
