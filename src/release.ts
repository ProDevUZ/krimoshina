import { check } from '../server/errors.mjs'

export function releaseFields({ edition, releaseDate }: Record<string, unknown>) {
  if (edition != null) {
    check(typeof edition === 'string' && edition.length <= 32 && !/[\x00-\x1f]/.test(edition),
      '상품 에디션을 확인해 주세요.')
  }
  if (releaseDate != null && releaseDate !== '') {
    check(typeof releaseDate === 'string' && /^\d{4}-\d\d-\d\d$/.test(releaseDate) &&
      Number.isFinite(Date.parse(releaseDate)) && new Date(releaseDate).toISOString().startsWith(releaseDate),
      '발매일을 확인해 주세요.')
  }
  return {
    ...(edition?.trim() && { edition: edition.trim() }),
    ...(releaseDate && { releaseDate }),
  }
}
