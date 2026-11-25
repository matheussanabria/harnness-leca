// "Perfil do negócio" section of the side panel (EP-26.02): brand fields of the project profile and the button that
// applies its colours and fonts to the carousel. Other profile fields (pain, terms, offer) live in the JSON file.
import { useEffect, useState } from "react";
import { applyBrand, brandFromProfile, DEFAULT_COLORS, LOCAL_FONTS, localFont } from "../../features/carousel/brand.ts";
import type { BusinessProfile } from "../../features/carousel/profileApi.ts";
import type { CarouselData } from "../../features/carousel/types.ts";
import type { BusinessProfileState } from "./useBusinessProfile.ts";

const HEX6 = /^#[0-9a-f]{6}$/i;
type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const text = (v: unknown): string => (typeof v === "string" && !/^\[[^\]]*\]$/.test(v) ? v : "");

interface Draft {
  nome: string;
  tom: string;
  principal: string;
  apoio: string;
  titulo: string;
  texto: string;
}

function draftOf(profile: BusinessProfile | null): Draft {
  const marca = obj(profile?.marca);
  const cores = obj(marca.cores);
  const fontes = obj(marca.fontes);
  const hex = (v: unknown, fallback: string) => (typeof v === "string" && HEX6.test(v) ? v : fallback);
  return {
    nome: text(obj(profile?.negocio).nome),
    tom: text(marca.tom_de_voz),
    principal: hex(cores.principal, DEFAULT_COLORS.principal),
    apoio: hex(cores.apoio, DEFAULT_COLORS.apoio),
    titulo: localFont(fontes.titulo) ?? "Archivo Black",
    texto: localFont(fontes.texto) ?? "Inter",
  };
}

function merge(profile: BusinessProfile, d: Draft): BusinessProfile {
  const negocio = { ...obj(profile.negocio), ...(d.nome ? { nome: d.nome } : {}) };
  const marca = obj(profile.marca);
  return {
    ...profile,
    negocio,
    marca: {
      ...marca,
      ...(d.tom ? { tom_de_voz: d.tom } : {}),
      cores: { ...obj(marca.cores), principal: d.principal, apoio: d.apoio },
      fontes: { ...obj(marca.fontes), titulo: d.titulo, texto: d.texto },
    },
  };
}

interface Props {
  state: BusinessProfileState;
  onNotice: (message: string) => void;
  data: CarouselData;
  repaint: (next: CarouselData) => void;
}

export function ProfileSection({ state, onNotice, data, repaint }: Props) {
  const onApply = (profile: BusinessProfile) => {
    const kit = brandFromProfile(profile);
    repaint(applyBrand(data, kit.paleta));
    onNotice(["Marca do perfil aplicada.", ...kit.warnings].join(" "));
  };
  const [draft, setDraft] = useState<Draft>(() => draftOf(state.profile));
  useEffect(() => setDraft(draftOf(state.profile)), [state.profile]);
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  if (state.status === "loading") return null;
  if (state.status === "error") return <p className="carousel-panel__hint">Perfil do negócio indisponível.</p>;

  const save = async (base: BusinessProfile) => {
    const message = await state.save(merge(base, draft));
    onNotice(message || "Perfil do negócio salvo.");
  };
  const fontSelect = (label: string, value: string, key: "titulo" | "texto") => (
    <label>
      {label}{" "}
      <select value={value} onChange={(e) => set({ [key]: e.target.value })}>
        {LOCAL_FONTS.map((f) => (
          <option key={f}>{f}</option>
        ))}
      </select>
    </label>
  );

  return (
    <fieldset>
      <legend>Perfil do negócio (projeto)</legend>
      {state.profile ? null : (
        <p className="carousel-panel__hint">
          Sem perfil. Ele guarda marca, tom de voz e dor do cliente para o chat e o modelo "Marca do perfil".
        </p>
      )}
      <label>
        Nome do negócio <input value={draft.nome} onChange={(e) => set({ nome: e.target.value })} />
      </label>
      <label>
        Tom de voz <input value={draft.tom} onChange={(e) => set({ tom: e.target.value })} />
      </label>
      <div className="carousel-panel__row">
        <label>
          Cor principal{" "}
          <input type="color" value={draft.principal} onChange={(e) => set({ principal: e.target.value })} />
        </label>
        <label>
          Cor de apoio <input type="color" value={draft.apoio} onChange={(e) => set({ apoio: e.target.value })} />
        </label>
      </div>
      {fontSelect("Fonte dos títulos", draft.titulo, "titulo")}
      {fontSelect("Fonte do texto", draft.texto, "texto")}
      <div className="carousel-panel__row">
        <button
          type="button"
          className="carousel-btn"
          disabled={state.saving}
          onClick={() => void save(state.profile ?? state.template ?? { versao: 1 })}
        >
          <i className="fa-solid fa-floppy-disk" aria-hidden="true" />{" "}
          {state.profile ? "Salvar perfil" : "Criar perfil"}
        </button>
        <button
          type="button"
          className="carousel-btn"
          disabled={!state.profile}
          title="Usa as cores e as fontes do perfil salvo, com contraste garantido"
          onClick={() => state.profile && onApply(state.profile)}
        >
          <i className="fa-solid fa-palette" aria-hidden="true" /> Aplicar marca
        </button>
      </div>
      <p className="carousel-panel__hint">Dor, termos e oferta: edite em context/perfil-negocio.json do projeto.</p>
    </fieldset>
  );
}
