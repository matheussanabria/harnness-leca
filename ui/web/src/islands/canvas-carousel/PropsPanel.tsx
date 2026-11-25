// Properties tab of the carousel dock (EP-26.16): with a layer selected, its content (PropertiesTab) and its look
// (LayerStyle); with none, the fields of the slide itself.
import { updateSlide } from "../../features/carousel/commands.ts";
import type { CarouselData, Slide } from "../../features/carousel/types.ts";
import { LayerStyle } from "./LayerStyle.tsx";
import { PropertiesTab } from "./PropertiesTab.tsx";
import { SlideFields } from "./SlideFields.tsx";

interface Props {
  data: CarouselData;
  index: number;
  slide: Slide;
  selected: string;
  repaint: (next: CarouselData, options?: { coalesce?: string }) => void;
  onImage: (file: File) => void;
  onOpenElements: () => void;
}

export function PropsPanel({ data, index, slide, selected, repaint, onImage, onOpenElements }: Props) {
  if (!selected)
    return (
      <>
        <p className="inspector-hint">Nenhuma camada selecionada: estes são os campos do slide {index + 1}.</p>
        <SlideFields
          slide={slide}
          onImage={onImage}
          onSlide={(patch) =>
            repaint(updateSlide(data, index, patch), { coalesce: `slide:${index}:${Object.keys(patch).join()}` })
          }
        />
      </>
    );
  return (
    <>
      <PropertiesTab data={data} index={index} selected={selected} repaint={repaint} onOpenElements={onOpenElements} />
      <LayerStyle data={data} index={index} id={selected} repaint={repaint} />
    </>
  );
}
