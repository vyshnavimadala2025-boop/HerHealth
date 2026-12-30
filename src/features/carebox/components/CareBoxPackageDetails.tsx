import { ImageOff, Info } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { CATEGORY_LABEL, type CareBoxPackage } from '../types'
import { Panel, PriceLine, TierChip } from './careboxUi'

interface CareBoxPackageDetailsProps {
  pkg: CareBoxPackage
  packages: CareBoxPackage[]
}

/** Package details (doc 03 §3.2). Photos are placeholders until real photography exists. */
function CareBoxPackageDetails({ pkg, packages }: CareBoxPackageDetailsProps) {
  const included = pkg.includesPackage ? packages.find((p) => p.slug === pkg.includesPackage) : undefined
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      <div
        className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-border bg-muted/40 text-muted-foreground"
        role="img"
        aria-label={`${pkg.name} photograph placeholder`}
      >
        <ImageOff className="size-8" aria-hidden="true" />
        <p className="text-caption">Product photography to come</p>
      </div>

      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <TierChip slug={pkg.slug}>{pkg.containsMenstrualProducts ? 'With menstrual care' : 'No menstrual products'}</TierChip>
          <h1 className="font-display text-3xl text-foreground">{pkg.name}</h1>
          <p className="text-body text-muted-foreground">{pkg.tagline}</p>
          <PriceLine price={pkg.price} />
        </div>

        <Panel aria-labelledby="pkg-contents" className="p-0 sm:p-0">
          <h2 id="pkg-contents" className="px-5 pt-5 text-lg font-medium text-foreground">
            What&apos;s inside
          </h2>
          {included && <p className="px-5 text-caption text-muted-foreground">Everything in the {included.name}, plus:</p>}
          <table className="mt-3 w-full text-sm">
            <caption className="sr-only">{pkg.name} contents</caption>
            <thead className="border-y border-border text-left text-caption text-muted-foreground">
              <tr>
                <th scope="col" className="px-5 py-2 font-medium">Item</th>
                <th scope="col" className="px-2 py-2 font-medium">Quantity</th>
                <th scope="col" className="px-5 py-2 font-medium">
                  <span className="sr-only">Personalisable</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {pkg.items.map((item) => (
                <tr key={item.name} className="border-b border-border last:border-0 align-top">
                  <td className="px-5 py-3">
                    <p className="font-medium text-foreground">{item.name}</p>
                    <p className="text-caption text-muted-foreground">
                      {CATEGORY_LABEL[item.category]} · {item.description}
                    </p>
                  </td>
                  <td className="px-2 py-3 whitespace-nowrap text-muted-foreground">{item.quantityLabel}</td>
                  <td className="px-5 py-3 text-right">
                    {item.personalisable && <Badge variant="outline">You choose</Badge>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <div className="flex gap-3 rounded-2xl border border-border bg-muted/40 p-4 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <p className="text-muted-foreground">
            Contents are suggestions and may change. Every product arrives sealed, with batch and expiry tracked.
            CareBox never includes medicines, supplements or treatments, and treats are simply treats.
          </p>
        </div>
      </div>
    </div>
  )
}

export default CareBoxPackageDetails
