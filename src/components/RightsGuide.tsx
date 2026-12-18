import type { UiCopy } from "../data/translations";
import { EditorialImage } from "./EditorialImage";

const SCALES_IMAGE = "/src/assets/images/nyaysetu_brass_scales_1797573444831.jpg";

interface RightsGuideProps {
  copy: UiCopy;
}

export function RightsGuide({ copy }: RightsGuideProps) {
  return (
    <section
      id="nalsa-help"
      aria-labelledby="rights-guide-heading"
      className="no-print mt-16 lg:mt-20 pt-12 lg:pt-16 border-t border-rule"
    >
      <div className="max-w-2xl">
        <p className="text-xs font-semibold text-gold-ink">{copy.guide.kicker}</p>
        <h2
          id="rights-guide-heading"
          className="text-2xl sm:text-3xl font-semibold text-espresso mt-2 leading-snug"
        >
          {copy.guide.heading}
        </h2>
        <p className="text-sm sm:text-base text-umber mt-3 leading-relaxed">{copy.guide.intro}</p>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        <div className="lg:col-span-5 flex flex-col">
          <figure className="bg-paper border border-rule rounded-2xl overflow-hidden flex-1 flex flex-col">
            <div className="flex-1 min-h-[220px]">
              <EditorialImage
                src={SCALES_IMAGE}
                alt={copy.guide.scalesCaption}
                className="aspect-[4/3] lg:aspect-auto lg:h-full object-center"
              />
            </div>
            <figcaption className="px-5 py-4 text-xs text-umber leading-relaxed">
              {copy.guide.scalesCaption}
            </figcaption>
          </figure>
        </div>

        <div className="lg:col-span-7 divide-y divide-rule flex flex-col justify-center">
          {copy.guide.points.map((point) => (
            <div key={point.title} className="py-5 first:pt-0 last:pb-0">
              <h3 className="text-lg font-semibold text-espresso">{point.title}</h3>
              <p className="text-sm text-umber mt-1.5 leading-relaxed max-w-2xl">{point.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
