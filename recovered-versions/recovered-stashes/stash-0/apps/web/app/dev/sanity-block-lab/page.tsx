import {headers} from "next/headers";
import Image from "next/image";
import {notFound} from "next/navigation";
import {PortableText} from "next-sanity";

import {ApothecarySlot} from "@/components/ApothecarySlot";
import {ApothecaryTaggedText} from "@/components/ApothecaryTaggedText";
import {HorizontalLineSection} from "@/components/HorizontalLineSection";
import {portableTextComponents} from "@/components/portableTextComponents";

export const dynamic = "force-dynamic";

const LOCAL_HOST_PATTERN = /^(localhost|127\.0\.0\.1|\[::1\]|::1)(:\d+)?$/i;

const portableTextDemoBody = [
  {
    _type: "block",
    _key: "title",
    style: "h1",
    markDefs: [],
    children: [{_type: "span", _key: "title-span", text: "Sanity Block Component Lab", marks: []}],
  },
  {
    _type: "block",
    _key: "intro",
    style: "normal",
    markDefs: [],
    children: [
      {
        _type: "span",
        _key: "intro-span",
        text: "This page renders mock portable text data through the same custom block renderer used on project pages.",
        marks: [],
      },
    ],
  },
  {
    _type: "multimediaComponent",
    _key: "grid-component",
    layout: "gridFrame",
    title: "Confusion Lab",
    gridSlots: {
      heading: "Confusion Lab",
      topLeftText: "Type",
      topRightText: "Ver. 01",
      bottomText: "ConFusion Lab",
    },
    items: [
      {
        _type: "mediaImage",
        demoSrc: "/watercolor/map.png",
        alt: "Grid center placeholder",
      },
    ],
  },
  {
    _type: "multimediaComponent",
    _key: "carousel-mixed",
    layout: "carousel",
    title: "Carousel Layout (Mixed Media)",
    items: [
      {
        _type: "mediaImage",
        demoSrc: "/watercolor/map.png",
        alt: "Watercolor map texture",
        caption: "Image item (local demo asset)",
      },
      {
        _type: "mediaVideo",
        demoSrc: "/watercolor/intro.webm",
        demoPosterSrc: "/watercolor/map.png",
        caption: "Video item (local demo asset)",
        accessibilityText: "Ink particles moving across the frame",
      },
      {
        _type: "mediaImage",
        demoSrc: "/watercolor/confusion-lab-text-logo.png",
        alt: "Confusion Lab logo",
        caption: "Second image item to verify snap behavior",
      },
    ],
  },
  {
    _type: "multimediaComponent",
    _key: "grid-two",
    layout: "grid",
    columns: 2,
    title: "Grid Layout (2 Columns)",
    sectionInfo: {
      heading: "World\nBuilding",
      tag: "B.1)",
      body: "Some think confusion means being lost. That's just ignorance.",
      position: "left",
    },
    items: [
      {
        _type: "mediaImage",
        demoSrc: "/watercolor/map.png",
        alt: "Map texture detail",
        caption: "Grid image A",
      },
      {
        _type: "mediaVideo",
        demoSrc: "/watercolor/intro.webm",
        demoPosterSrc: "/watercolor/map.png",
        caption: "Grid video B",
        accessibilityText: "A watercolor animation on paper texture",
      },
    ],
  },
  {
    _type: "multimediaComponent",
    _key: "grid-three",
    layout: "grid",
    columns: 3,
    title: "Grid Layout (3 Columns)",
    sectionInfo: {
      heading: "Right\nSide Info",
      tag: "C.2)",
      body: "Same optional block rendered to the right of media grid.",
      position: "right",
    },
    items: [
      {
        _type: "mediaImage",
        demoSrc: "/watercolor/map.png",
        alt: "Map texture detail",
        caption: "Grid image A",
      },
      {
        _type: "mediaImage",
        demoSrc: "/watercolor/confusion-lab-text-logo.png",
        alt: "Confusion Lab logo",
        caption: "Grid image B",
      },
      {
        _type: "mediaVideo",
        demoSrc: "/watercolor/intro.webm",
        demoPosterSrc: "/watercolor/map.png",
        caption: "Grid video C",
        accessibilityText: "Moving watercolor pigment",
      },
    ],
  },
  {
    _type: "multimediaComponent",
    _key: "grid-four",
    layout: "grid",
    columns: 4,
    title: "Grid Layout (4 Columns)",
    items: [
      {
        _type: "mediaImage",
        demoSrc: "/watercolor/map.png",
        alt: "Map texture detail",
        caption: "Item 1",
      },
      {
        _type: "mediaImage",
        demoSrc: "/watercolor/confusion-lab-text-logo.png",
        alt: "Confusion Lab logo",
        caption: "Item 2",
      },
      {
        _type: "mediaVideo",
        demoSrc: "/watercolor/intro.webm",
        demoPosterSrc: "/watercolor/map.png",
        caption: "Item 3",
        accessibilityText: "Watercolor simulation frame sequence",
      },
      {
        _type: "mediaImage",
        demoSrc: "/watercolor/stamp.png",
        alt: "Watercolor stamp texture",
        caption: "Item 4",
      },
    ],
  },
  {
    _type: "multimediaComponent",
    _key: "sticky-scroll",
    layout: "stickyScroll",
    stickyInfo: {
      title: "World Building",
      tocItems: ["Dot", "Blob", "Fusion", "Gooyness"],
      tag: "B.1)",
      body: "Some think confusion means being lost. That's just ignorance. True confusion begins after inertia, when every known formula is exhausted, and you're forced to plunge into the unknown.",
    },
    items: [
      {
        _type: "mediaImage",
        demoSrc: "/watercolor/map.png",
        alt: "Map texture detail",
        caption: "Dot",
      },
      {
        _type: "mediaVideo",
        demoSrc: "/watercolor/intro.webm",
        demoPosterSrc: "/watercolor/map.png",
        caption: "Blob",
        accessibilityText: "A watercolor animation on paper texture",
      },
      {
        _type: "mediaImage",
        demoSrc: "/watercolor/confusion-lab-text-logo.png",
        alt: "Confusion Lab logo",
        caption: "Fusion",
      },
      {
        _type: "mediaImage",
        demoSrc: "/watercolor/stamp.png",
        alt: "Watercolor stamp texture",
        caption: "Gooyness",
      },
    ],
  },
  {
    _type: "sectionText",
    _key: "section-text-two-lines",
    headingLines: ["Guiding", "Question"],
    body:
      "What if a collage of photographs started to move? How would the individual pieces of photographs interact with each other? Would they be an independent being or just a fragment of a whole?",
  },
  {
    _type: "sectionText",
    _key: "section-text-three-lines",
    headingLines: ["Apothecary", "Grid", "System"],
    body:
      "A guiding structure can hold contradiction and precision at once. How can a visual system stay coherent while still letting each fragment remain distinct?",
  },
];

const normalizeHost = (rawHost: string | null): string | null => {
  if (!rawHost) return null;
  return rawHost.split(",")[0]?.trim().toLowerCase() ?? null;
};

async function isLocalDevRequest() {
  if (process.env.NODE_ENV !== "development") return false;

  const requestHeaders = await headers();
  const host = normalizeHost(requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host"));

  if (!host) return false;
  return LOCAL_HOST_PATTERN.test(host);
}

export default async function SanityBlockLabPage() {
  if (!(await isLocalDevRequest())) {
    notFound();
  }

  return (
    <main className="container mx-auto min-h-screen max-w-5xl px-6 py-10">
      <div className="prose max-w-none [&>*+*]:mt-28 md:[&>*+*]:mt-36">
        <PortableText value={portableTextDemoBody} components={portableTextComponents} />
      </div>
      <section className="not-prose mt-20">
        <HorizontalLineSection title="Single Line" />
      </section>
      <section className="not-prose mt-16 space-y-8">
        <h2 className="text-2xl [font-family:var(--font-confusion-sans)]">Apothecary Component Lab</h2>

        <div className="grid gap-6 md:grid-cols-2">
          <ApothecarySlot direction="row" height={168} className="bg-[#f6f4ef]">
            <ApothecarySlot direction="col" width="36%" className="items-center justify-center">
              <span className="text-sm uppercase tracking-[0.08em] [font-family:Inter,var(--font-geist-sans),sans-serif]">
                col slot
              </span>
            </ApothecarySlot>
            <ApothecarySlot direction="col" width="flex" className="items-center justify-center">
              <span className="text-sm uppercase tracking-[0.08em] [font-family:Inter,var(--font-geist-sans),sans-serif]">
                flex slot
              </span>
            </ApothecarySlot>
          </ApothecarySlot>

          <ApothecarySlot direction="col" height={168} className="bg-[#f6f4ef] justify-center">
            <ApothecaryTaggedText
              tag="Sample Tag"
              body={"This is ApothecaryTaggedText\nwith typewriter body."}
              className="py-4"
              bodyClassName="text-[1.9rem]"
            />
          </ApothecarySlot>
        </div>

        <ApothecarySlot
          direction="col"
          lineVisibility={{left: false, right: false}}
          className="w-full overflow-hidden bg-[#f2f0ea] shadow-[0_4px_20px_rgba(0,0,0,0.08)]"
        >
          <ApothecarySlot direction="row" height={118}>
            <ApothecarySlot direction="col" width="24%" className="justify-center">
              <ApothecaryTaggedText
                tag="Kind"
                body={"Motion\nPicture"}
                className="py-4"
                bodyClassName="text-[clamp(1.7rem,2vw,2.3rem)]"
              />
            </ApothecarySlot>
            <ApothecarySlot direction="col" width="flex" className="items-center justify-center px-8">
              <h3 className="text-center text-[clamp(2.4rem,5.1vw,5rem)] leading-[0.95] [font-family:var(--font-confusion-sans)]">
                Double Exposure
              </h3>
            </ApothecarySlot>
          </ApothecarySlot>

          <ApothecarySlot direction="row">
            <ApothecarySlot direction="col" width="24%" className="justify-start">
              <ApothecaryTaggedText
                tag="Tags"
                body={"Double Exposure,\nTheseus' Paradox,\nUnspoken Waves"}
                className="pt-6"
                bodyClassName="text-[clamp(1.6rem,1.8vw,2.2rem)]"
              />
            </ApothecarySlot>

            <ApothecarySlot direction="col" width="flex">
              <ApothecarySlot direction="row" height={452}>
                <ApothecarySlot direction="col" width="52%" className="p-2">
                  <div className="relative h-full w-full overflow-hidden bg-[#d8d1bf]">
                    <Image
                      src="/watercolor/map.png"
                      alt="Blurry watercolor artwork in apothecary slot"
                      fill
                      sizes="(max-width: 768px) 100vw, 50vw"
                      className="object-cover opacity-85 saturate-60"
                    />
                  </div>
                </ApothecarySlot>

                <ApothecarySlot direction="col" width="48%">
                  <ApothecarySlot direction="row" height="36%">
                    <ApothecaryTaggedText tag="Date" body="October 8, 2025" className="pt-6" bodyClassName="text-[2.45rem]" />
                  </ApothecarySlot>
                  <ApothecarySlot direction="row" height="64%">
                    <ApothecaryTaggedText
                      tag="Abstract"
                      body={"We love to build.\nBut we also love to\nthink... A lot."}
                      className="pt-6"
                      bodyClassName="text-[clamp(1.8rem,2.2vw,2.9rem)]"
                    />
                  </ApothecarySlot>
                </ApothecarySlot>
              </ApothecarySlot>

              <ApothecarySlot direction="row" height={330}>
                <ApothecaryTaggedText
                  tag="Description"
                  body={
                    "We collaborate with poets and engineers,\nexecutives and pirates.\n\nWe also p5js with poets and engineers,\nexecutives and pirates."
                  }
                  className="pt-5"
                  bodyClassName="text-[clamp(1.6rem,2.1vw,3rem)]"
                />
              </ApothecarySlot>
            </ApothecarySlot>
          </ApothecarySlot>
        </ApothecarySlot>
      </section>
    </main>
  );
}
