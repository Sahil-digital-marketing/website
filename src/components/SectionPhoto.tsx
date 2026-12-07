import type { HomeImage } from '../data/homeImages'

export function SectionPhoto({ image, eager = false }: { image: HomeImage, eager?: boolean }) {
  const { mobileSrcSet, ...source } = image
  return (
    <div className="section-photo" aria-hidden="true">
      <picture>
        {mobileSrcSet && <source media="(max-width: 900px)" srcSet={mobileSrcSet} sizes="100vw" type="image/webp" />}
        <img {...source} alt="" sizes="100vw" loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} decoding="async" />
      </picture>
    </div>
  )
}
