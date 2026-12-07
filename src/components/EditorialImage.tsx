import type { HomeImage } from '../data/homeImages'

type EditorialImageProps = {
  image: HomeImage
  sizes: string
  className?: string
  loading?: 'eager' | 'lazy'
}

export function EditorialImage({ image, sizes, className, loading = 'lazy' }: EditorialImageProps) {
  const { mobileSrcSet: _mobileSrcSet, ...source } = image
  return <img {...source} sizes={sizes} className={className} loading={loading} decoding="async" />
}
