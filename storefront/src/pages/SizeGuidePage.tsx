import { useMemo, useState } from 'react';
import { ArrowRight, Footprints, Ruler, Shirt } from 'lucide-react';

interface SizeGuidePageProps {
  onNavigate: (path: string) => void;
}

const CLOTHING_GUIDE = [
  { size: '0-3M', age: '0 à 3 mois', heightMin: 50, heightMax: 60, chest: '41–44 cm' },
  { size: '6-9M', age: '6 à 9 mois', heightMin: 67, heightMax: 72, chest: '46–48 cm' },
  { size: '12-18M', age: '12 à 18 mois', heightMin: 74, heightMax: 83, chest: '49–51 cm' },
  { size: '2A', age: '2 ans', heightMin: 84, heightMax: 92, chest: '52–54 cm' },
  { size: '3A', age: '3 ans', heightMin: 93, heightMax: 98, chest: '54–56 cm' },
  { size: '4A', age: '4 ans', heightMin: 99, heightMax: 105, chest: '56–58 cm' },
  { size: '6A', age: '5 à 6 ans', heightMin: 106, heightMax: 116, chest: '59–62 cm' },
  { size: '8A', age: '7 à 8 ans', heightMin: 117, heightMax: 128, chest: '63–67 cm' },
  { size: '10A', age: '9 à 10 ans', heightMin: 129, heightMax: 140, chest: '68–72 cm' },
  { size: '12A', age: '11 à 12 ans', heightMin: 141, heightMax: 152, chest: '73–78 cm' },
  { size: '14A', age: '13 à 14 ans', heightMin: 153, heightMax: 164, chest: '79–84 cm' },
];

const SHOE_GUIDE = [
  { eu: '20', footMin: 11.8, footMax: 12.4, ageHint: '12–18 mois' },
  { eu: '22', footMin: 12.5, footMax: 13.7, ageHint: '18–24 mois' },
  { eu: '24', footMin: 13.8, footMax: 15.0, ageHint: '2–3 ans' },
  { eu: '26', footMin: 15.1, footMax: 16.3, ageHint: '3–4 ans' },
  { eu: '28', footMin: 16.4, footMax: 17.6, ageHint: '4–5 ans' },
  { eu: '30', footMin: 17.7, footMax: 18.9, ageHint: '5–6 ans' },
  { eu: '32', footMin: 19.0, footMax: 20.2, ageHint: '7–8 ans' },
  { eu: '34', footMin: 20.3, footMax: 21.5, ageHint: '8–9 ans' },
  { eu: '36', footMin: 21.6, footMax: 22.8, ageHint: '10–11 ans' },
  { eu: '38', footMin: 22.9, footMax: 24.2, ageHint: '12–13 ans' },
];

export function SizeGuidePage({ onNavigate }: SizeGuidePageProps) {
  const [childHeight, setChildHeight] = useState(112);
  const [footLength, setFootLength] = useState(16.5);

  const recommendedClothing = useMemo(() => {
    const found = CLOTHING_GUIDE.find(
      (row) => childHeight >= row.heightMin && childHeight <= row.heightMax,
    );
    if (found) return found;
    return childHeight < 50 ? CLOTHING_GUIDE[0] : CLOTHING_GUIDE[CLOTHING_GUIDE.length - 1];
  }, [childHeight]);

  const recommendedShoe = useMemo(() => {
    // Add 0.6cm comfort margin for growing feet
    const target = footLength + 0.6;
    const found = SHOE_GUIDE.find((row) => target <= row.footMax);
    return found ?? SHOE_GUIDE[SHOE_GUIDE.length - 1];
  }, [footLength]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <h1 className="font-editorial section-display font-medium text-[#231915]">
          Guide des tailles &amp; pointures
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#62564F]">
          Les enfants grandissent vite. Utilisez nos deux calculateurs ci-dessous pour choisir la coupe idéale dès la première commande — et rassurez-vous, l&apos;échange de taille reste offert sous 7 jours.
        </p>
      </div>

      {/* Interactive Calculators — side-by-side on unfolded Fold/iPhone Duo */}
      <div className="fold-dual-pane mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Clothing Height Calculator */}
        <section className="rounded-3xl border border-[#E5DDD2] bg-white p-6 sm:p-8">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[#1F6478]">
            <Shirt className="h-4.5 w-4.5" aria-hidden="true" />
            Calculateur taille vêtement
          </div>
          <p className="mt-2 text-xs text-[#62564F]">
            Glissez le curseur jusqu&apos;à la stature de votre enfant (en centimètres).
          </p>

          <div className="mt-6">
            <div className="flex items-baseline justify-between">
              <label htmlFor="height-range" className="text-xs font-medium text-[#62564F]">
                Taille de l&apos;enfant
              </label>
              <span className="font-mono text-lg font-bold text-[#231915] tabular-nums">
                {childHeight} cm
              </span>
            </div>
            <input
              id="height-range"
              type="range"
              min={52}
              max={162}
              value={childHeight}
              onChange={(e) => setChildHeight(Number(e.target.value))}
              className="mt-3 w-full accent-[#1F6478]"
            />
            <div className="mt-1 flex justify-between font-mono text-[11px] text-[#857870]">
              <span>52 cm</span>
              <span>110 cm</span>
              <span>162 cm</span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#EAF4F7] p-4 min-[360px]:p-5">
            <div>
              <p className="text-xs font-medium text-[#164C5C]">Taille conseillée</p>
              <p className="font-mono text-3xl font-bold text-[#164C5C]">
                {recommendedClothing.size}
              </p>
              <p className="mt-0.5 text-xs text-[#164C5C]/80">
                Environ {recommendedClothing.age} ({recommendedClothing.heightMin}–{recommendedClothing.heightMax} cm)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(`/vetements?taille=${encodeURIComponent(recommendedClothing.size)}`)}
              className="maison-btn inline-flex items-center gap-1.5 rounded-full bg-[#1F6478] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#164C5C]"
            >
              Voir en {recommendedClothing.size}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* Shoe Foot-Length Calculator */}
        <section className="rounded-3xl border border-[#E5DDD2] bg-white p-6 sm:p-8">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[#9D3E58]">
            <Footprints className="h-4.5 w-4.5" aria-hidden="true" />
            Calculateur pointure chaussure
          </div>
          <p className="mt-2 text-xs text-[#62564F]">
            Posez le pied de l&apos;enfant sur une feuille, mesurez du talon au gros orteil (nous ajoutons automatiquement 6 mm de marge de confort).
          </p>

          <div className="mt-6">
            <div className="flex items-baseline justify-between">
              <label htmlFor="foot-range" className="text-xs font-medium text-[#62564F]">
                Longueur réelle du pied
              </label>
              <span className="font-mono text-lg font-bold text-[#231915] tabular-nums">
                {footLength.toFixed(1)} cm
              </span>
            </div>
            <input
              id="foot-range"
              type="range"
              min={11.5}
              max={23.5}
              step={0.1}
              value={footLength}
              onChange={(e) => setFootLength(Number(e.target.value))}
              className="mt-3 w-full accent-[#C8647F]"
            />
            <div className="mt-1 flex justify-between font-mono text-[11px] text-[#857870]">
              <span>11,5 cm</span>
              <span>17,5 cm</span>
              <span>23,5 cm</span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#FCF1F4] p-4 min-[360px]:p-5">
            <div>
              <p className="text-xs font-medium text-[#9D3E58]">Pointure conseillée</p>
              <p className="font-mono text-3xl font-bold text-[#9D3E58]">
                EU {recommendedShoe.eu}
              </p>
              <p className="mt-0.5 text-xs text-[#9D3E58]/80">
                Repère moyen : {recommendedShoe.ageHint}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(`/chaussures?taille=${encodeURIComponent(recommendedShoe.eu)}`)}
              className="maison-btn inline-flex items-center gap-1.5 rounded-full bg-[#C8647F] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#AE4E68]"
            >
              Voir en EU {recommendedShoe.eu}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>

      {/* Measuring Tip Banner */}
      <div className="mt-8 flex items-start gap-3.5 rounded-2xl border border-[#E5DDD2] bg-[#F2ECE3]/65 p-5 text-sm text-[#62564F]">
        <Ruler className="mt-0.5 h-5 w-5 shrink-0 text-[#1F6478]" aria-hidden="true" />
        <p>
          <strong className="font-semibold text-[#231915]">Conseil EstouKids :</strong> Entre deux tailles de vêtement ou deux pointures, choisissez toujours la taille supérieure pour laisser à votre enfant toute son aisance.
        </p>
      </div>

      {/* Complete Reference Tables */}
      <div className="fold-dual-pane mt-12 grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-[#E5DDD2] bg-white">
          <div className="border-b border-[#E5DDD2] bg-[#F2ECE3]/55 px-5 py-4">
            <h2 id="clothing-size-table-title" className="font-editorial text-xl font-medium text-[#231915]">
              Tableau des tailles vêtements
            </h2>
          </div>
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="clothing-size-table-title"
            className="table-scroll"
          >
            <table className="w-full min-w-[320px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5DDD2] text-[#62564F]">
                  <th className="px-5 py-3 font-semibold">Taille</th>
                  <th className="px-4 py-3 font-semibold">Âge repère</th>
                  <th className="px-4 py-3 font-semibold">Stature</th>
                  <th className="px-5 py-3 font-semibold">Tour poitrine</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DF]">
                {CLOTHING_GUIDE.map((row) => (
                  <tr
                    key={row.size}
                    className={row.size === recommendedClothing.size ? 'bg-[#EAF4F7]/65' : ''}
                  >
                    <td className="px-5 py-3 font-mono font-semibold text-[#231915]">{row.size}</td>
                    <td className="px-4 py-3 text-[#62564F]">{row.age}</td>
                    <td className="px-4 py-3 font-mono text-[#231915]">
                      {row.heightMin}–{row.heightMax} cm
                    </td>
                    <td className="px-5 py-3 font-mono text-[#62564F]">{row.chest}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#E5DDD2] bg-white">
          <div className="border-b border-[#E5DDD2] bg-[#F2ECE3]/55 px-5 py-4">
            <h2 id="shoe-size-table-title" className="font-editorial text-xl font-medium text-[#231915]">
              Tableau des pointures chaussures
            </h2>
          </div>
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="shoe-size-table-title"
            className="table-scroll"
          >
            <table className="w-full min-w-[290px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5DDD2] text-[#62564F]">
                  <th className="px-5 py-3 font-semibold">Pointure</th>
                  <th className="px-4 py-3 font-semibold">Longueur pied</th>
                  <th className="px-5 py-3 font-semibold">Âge indicatif</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DF]">
                {SHOE_GUIDE.map((row) => (
                  <tr
                    key={row.eu}
                    className={row.eu === recommendedShoe.eu ? 'bg-[#FCF1F4]/70' : ''}
                  >
                    <td className="px-5 py-3 font-mono font-semibold text-[#231915]">EU {row.eu}</td>
                    <td className="px-4 py-3 font-mono text-[#231915]">
                      {row.footMin.toFixed(1)}–{row.footMax.toFixed(1)} cm
                    </td>
                    <td className="px-5 py-3 text-[#62564F]">{row.ageHint}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
