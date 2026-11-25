// "Marcas" section of the side panel (EP-26.12): the main brand of the profile and its variations, each applied with
// the same contrast rules, plus a form that saves a new variation into the business profile.
import { useState } from "react";
import {
  applyBrand,
  brandFromOption,
  brandOptions,
  DEFAULT_COLORS,
  LOCAL_FONTS,
} from "../../features/carousel/brand.ts";
import type { BusinessProfile } from "../../features/carousel/profileApi.ts";
import type { CarouselData } from "../../features/carousel/types.ts";
import type { BusinessProfileState } from "./useBusinessProfile.ts";

const MAX_VARIATIONS = 8;
const HEX6 = /^#[0-9a-f]{6}$/i;
type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const hexOr = (v: unknown, fallback: string): string => (typeof v === "string" && HEX6.test(v) ? v : fallback);

interface Props {
  state: BusinessProfileState;
  data: CarouselData;
  repaint: (next: CarouselData) => void;
  onNotice: (message: string) => void;
}

const EMPTY: { nome: string; principal: string; apoio: string; titulo: string; texto: string } = {
  nome: "",
  principal: DEFAULT_COLORS.principal,
  apoio: DEFAULT_COLORS.apoio,
  titulo: "Archivo Black",
  texto: "Inter",
};

export function BrandsSection({ state, data, repaint, onNotice }: Props) {
  const [draft, setDraft] = useState(EMPTY);
  const profile = state.profile;
  if (state.status !== "ready") return null;
  if (!profile) return <p className="carousel-panel__hint">Salve o perfil do negócio para criar outras marcas.</p>;

  const marca = obj(profile.marca);
  const variations = Array.isArray(marca.variacoes) ? (marca.variacoes as unknown[]) : [];
  const saveVariations = async (next: unknown[], done: string) => {
    const updated: BusinessProfile = { ...profile, marca: { ...marca, variacoes: next } };
    onNotice((await state.save(updated)) || done);
  };
  const add = async () => {
    const nova = {
      nome: draft.nome.trim(),
      cores: { principal: draft.principal, apoio: draft.apoio },
      fontes: { titulo: draft.titulo, texto: draft.texto },
    };
    await saveVariations([...variations, nova], `Marca "${nova.nome}" salva no perfil.`);
    setDraft(EMPTY);
  };
  const fontSelect = (label: string, key: "titulo" | "texto") => (
    <label>
      {label}{" "}
      <select value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}>
        {LOCAL_FONTS.map((f) => (
          <option key={f}>{f}</option>
        ))}
      </select>
    </label>
  );

  return (
    <fieldset>
      <legend>Marcas do perfil</legend>
      <ul className="carousel-brands">
        {brandOptions(profile).map((o, k) => {
          const cores = obj(obj(o.spec).cores);
          const fontes = obj(obj(o.spec).fontes);
          return (
            <li key={o.id} className="carousel-brand">
              <span
                className="carousel-brand__swatch"
                style={{ background: hexOr(cores.principal, DEFAULT_COLORS.principal) }}
              />
              <span
                className="carousel-brand__swatch"
                style={{ background: hexOr(cores.apoio, DEFAULT_COLORS.apoio) }}
              />
              <span className="carousel-brand__name">
                {o.nome}
                <small> {[fontes.titulo, fontes.texto].filter((f) => typeof f === "string").join(" + ")}</small>
              </span>
              <button
                type="button"
                className="carousel-btn"
                onClick={() => {
                  const kit = brandFromOption(o);
                  repaint(applyBrand(data, kit.paleta));
                  onNotice([`Marca "${o.nome}" aplicada.`, ...kit.warnings].join(" "));
                }}
              >
                <i className="fa-solid fa-palette" aria-hidden="true" /> Aplicar
              </button>
              {k > 0 ? (
                <button
                  type="button"
                  className="carousel-btn"
                  aria-label={`Remover a marca ${o.nome}`}
                  disabled={state.saving}
                  onClick={() =>
                    void saveVariations(
                      variations.filter((_, i) => i !== k - 1),
                      `Marca "${o.nome}" removida.`,
                    )
                  }
                >
                  <i className="fa-solid fa-trash" aria-hidden="true" />
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
      {variations.length < MAX_VARIATIONS ? (
        <>
          <p className="carousel-panel__hint">Nova marca</p>
          <label>
            Nome{" "}
            <input value={draft.nome} maxLength={60} onChange={(e) => setDraft({ ...draft, nome: e.target.value })} />
          </label>
          <div className="carousel-panel__row">
            <label>
              Cor principal{" "}
              <input
                type="color"
                value={draft.principal}
                onChange={(e) => setDraft({ ...draft, principal: e.target.value })}
              />
            </label>
            <label>
              Cor de apoio{" "}
              <input type="color" value={draft.apoio} onChange={(e) => setDraft({ ...draft, apoio: e.target.value })} />
            </label>
          </div>
          {fontSelect("Fonte dos títulos", "titulo")}
          {fontSelect("Fonte do texto", "texto")}
          <button
            type="button"
            className="carousel-btn"
            disabled={!draft.nome.trim() || state.saving}
            onClick={() => void add()}
          >
            <i className="fa-solid fa-plus" aria-hidden="true" /> Salvar marca
          </button>
        </>
      ) : (
        <p className="carousel-panel__hint">Limite de {MAX_VARIATIONS} marcas extras atingido.</p>
      )}
    </fieldset>
  );
}
