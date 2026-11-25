// Carousel island (EP-26.01). Embedded in the Design workspace: the side catalog picks the carousel (params[0]).
import { useMemo } from "react";
import { createCarouselApi } from "../../features/carousel/api.ts";
import { EmptyPane } from "../../shared/EmptyPane";
import type { IslandProps } from "../../shared/island";
import { CarouselEditor } from "./CarouselEditor";
import "./carousel.css";
import "./carousel-overlays.css";
import "./carousel-panels.css";
import "./slides.css";
import "./slides-templates.css";
import "./slides-blocks.css";
import "./slides-chrome.css";
import "./layer-style.css";
import "../../shared/inspector/inspector.css";
import "../../shared/dock/dock.css";

export function CarouselIsland({ slug, params }: IslandProps) {
  const api = useMemo(() => createCarouselApi(slug), [slug]);
  const id = params[0];
  return (
    <div className="carousel-island">
      {id ? (
        <CarouselEditor key={id} api={api} id={id} />
      ) : (
        <EmptyPane
          icon="fa-images"
          title="Nenhum carrossel aberto"
          hint="Escolha um carrossel no catálogo ou crie um novo."
        />
      )}
    </div>
  );
}
