import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Check, ChevronRight, ImagePlus, PackageOpen, X } from 'lucide-react'
import type { Catalog, Category, Product } from '../types'
import { type Controls, Empty, money, normalized, request, SearchField, SelectField, Spinner } from './ui'

export function Products({
  catalog,
  text,
  onSearch,
  onOpen,
}: {
  catalog: Catalog
  text: string
  onSearch: (text: string) => void
  onOpen: (id: string) => void
}) {
  const { categories, products } = catalog
  const categoryName = (product: Product) =>
    categories.find((category) => category.id === product.categoryId)?.name
  const search = normalized(text)
  const result = products.filter((product) =>
    [product.name, product.artist, categoryName(product) || ''].some((value) =>
      normalized(value).includes(search),
    ),
  )
  return (
    <>
      <div className="adm-toolbar">
        <h2>
          전체 상품 <span>{result.length}</span>
        </h2>
        <SearchField value={text} onChange={onSearch} placeholder="상품명, 아티스트, 카테고리 검색" />
      </div>
      <div className="adm-list adm-products">
        <div className="adm-list-label">
          <span>상품명</span>
          <span>카테고리</span>
          <span>가격</span>
          <span>판매 상태</span>
        </div>
        {result.map((product) => (
          <button className="adm-row" key={product.id} onClick={() => onOpen(product.id)}>
            <span className="adm-product-title">
              <img loading="lazy" src={product.images[0]} alt="" />
              <span>
                <small>{product.artist}</small>
                <b>{product.name}</b>
              </span>
            </span>
            <span className="adm-category">{categoryName(product)}</span>
            <b className="adm-value">{money(product.price)}</b>
            <span
              className={
                'adm-chip ' +
                (!product.visible
                  ? 'adm-hidden'
                  : product.available
                    ? 'adm-status-completed'
                    : 'adm-status-new')
              }
            >
              {!product.visible ? '비공개' : product.available ? '판매 중' : '품절'}
            </span>
            <ChevronRight className="adm-row-mark" size={18} aria-hidden="true" />
          </button>
        ))}
        {!result.length && (
          <Empty>
            <PackageOpen size={30} strokeWidth={1.5} aria-hidden="true" />
            {text ? '검색 결과가 없습니다.' : '등록한 상품이 없습니다.'}
            {text && (
              <button className="adm-link" onClick={() => onSearch('')}>
                전체 상품 보기
              </button>
            )}
          </Empty>
        )}
      </div>
    </>
  )
}

type Photo = { src: string; file?: File }

function PhotoInput({ photos, change }: { photos: Photo[]; change: (photos: Photo[]) => void }) {
  const [error, setError] = useState('')
  const urls = useRef(new Set<string>())
  useEffect(() => {
    const active = urls.current
    return () => active.forEach((url) => URL.revokeObjectURL(url))
  }, [])
  function add(files: File[]) {
    setError('')
    if (photos.length + files.length > 6) return setError('이미지는 최대 6장까지 추가할 수 있습니다.')
    if (
      files.some(
        (file) =>
          !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
          !file.size ||
          file.size > 5 * 1024 * 1024,
      )
    ) {
      return setError('5MB 이하의 JPG, PNG, WebP 파일만 추가할 수 있습니다.')
    }
    change([
      ...photos,
      ...files.map((file) => {
        const src = URL.createObjectURL(file)
        urls.current.add(src)
        return { file, src }
      }),
    ])
  }
  function remove(photo: Photo) {
    setError('')
    if (photo.file) {
      URL.revokeObjectURL(photo.src)
      urls.current.delete(photo.src)
    }
    change(photos.filter((item) => item !== photo))
  }
  return (
    <section className="adm-panel">
      <h2>
        상품 이미지 <span>{photos.length}/6</span>
      </h2>
      <div className="adm-photos">
        {photos.map((photo, index) => (
          <div key={photo.src + ':' + index} className="adm-photo">
            <button
              type="button"
              className="adm-cover"
              aria-pressed={index === 0}
              aria-label={'이미지 ' + (index + 1) + ' 대표로 지정'}
              onClick={() => {
                if (index) change([photo, ...photos.filter((item) => item !== photo)])
              }}
            >
              <img src={photo.src} alt="" />
              {index === 0 && <span>대표</span>}
            </button>
            <button
              type="button"
              className="adm-photo-delete"
              aria-label={'이미지 ' + (index + 1) + ' 삭제'}
              onClick={() => remove(photo)}
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
      {photos.length < 6 && (
        <label className="adm-upload">
          <ImagePlus size={18} />
          이미지 추가
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            onChange={(event) => {
              add(Array.from(event.target.files ?? []))
              event.target.value = ''
            }}
          />
        </label>
      )}
      <p className="adm-sub">
        장당 5MB 이하의 JPG, PNG, WebP 파일
        <br />
        사진을 누르면 대표 이미지로 지정됩니다.
      </p>
      {error && (
        <p role="alert" className="adm-problem">
          {error}
        </p>
      )}
    </section>
  )
}

export function ProductEditor({
  categories,
  product,
  onSave,
  controls,
}: {
  categories: Category[]
  product?: Product
  onSave: (product: Product) => void
  controls: Controls
}) {
  const { busy, run, dirty } = controls
  const [photos, setPhotos] = useState<Photo[]>(() => product?.images.map((src) => ({ src })) ?? [])
  const [categoryId, setCategoryId] = useState(product?.categoryId || categories[0]?.id || '')
  const uploaded = useRef(new WeakMap<File, string>())

  async function uploadImages() {
    const images: string[] = []
    for (const { src, file } of photos) {
      if (!file) {
        images.push(src)
        continue
      }
      let path = uploaded.current.get(file)
      if (!path) {
        const { url } = await request<{ url: string }>('images', 'POST', file)
        uploaded.current.set(file, url)
        path = url
      }
      images.push(path)
    }
    if (new Set(images).size !== images.length)
      throw new Error('같은 사진이 여러 장 있습니다. 중복된 사진을 삭제해 주세요.')
    return images
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const read = (name: string) => String(form.get(name) || '').trim()
    run(
      async () => {
        const options = read('options')
          .split(',')
          .map((option) => option.trim())
          .filter(Boolean)
        if (!read('name') || !read('artist')) throw new Error('아티스트와 상품명을 입력해 주세요.')
        if (options.length > 50 || options.some((option) => option.length > 100)) {
          throw new Error('옵션은 각각 100자 이하로 최대 50개까지 등록할 수 있습니다.')
        }
        if (new Set(options).size !== options.length) throw new Error('같은 이름의 옵션이 있습니다.')
        if (!photos.length) throw new Error('상품 이미지를 한 장 이상 추가해 주세요.')
        const details = {
          ...product,
          artist: read('artist'),
          name: read('name'),
          categoryId,
          price: Number(read('price')),
          description: read('description'),
          options,
          visible: form.has('visible'),
          available: form.has('available'),
          images: await uploadImages(),
        }
        const path = product ? 'products/' + encodeURIComponent(product.id) : 'products'
        const saved = await request<Product>(path, product ? 'PUT' : 'POST', details)
        dirty(false)
        onSave(saved)
      },
      product ? '상품을 저장했습니다.' : '상품을 등록했습니다.',
    )
  }

  return (
    <form onSubmit={submit} onChange={() => dirty(true)}>
      <fieldset disabled={busy} className="adm-columns">
        <section className="adm-panel adm-fields">
          <label>
            아티스트 / 브랜드
            <input name="artist" maxLength={80} required defaultValue={product?.artist} />
          </label>
          <label>
            상품명
            <input name="name" maxLength={150} required defaultValue={product?.name} />
          </label>
          <div className="adm-pair">
            <label>
              카테고리
              <SelectField label="카테고리" value={categoryId} onChange={setCategoryId}>
                {categories.map((category) => (
                  <option value={category.id} key={category.id}>
                    {category.name}
                  </option>
                ))}
              </SelectField>
            </label>
            <label>
              가격 (원)
              <input
                name="price"
                type="number"
                inputMode="numeric"
                min="1"
                max="999999999"
                required
                defaultValue={product?.price}
              />
            </label>
          </div>
          <label>
            상품 설명
            <textarea name="description" maxLength={4000} rows={6} defaultValue={product?.description} />
          </label>
          <label>
            옵션 (선택)
            <input
              name="options"
              defaultValue={product?.options.join(', ')}
              placeholder="하늘 버전, 구름 버전"
            />
            <small>옵션이 여러 개라면 쉼표로 구분해 주세요.</small>
          </label>
        </section>
        <div className="adm-stack">
          <PhotoInput
            photos={photos}
            change={(next) => {
              dirty(true)
              setPhotos(next)
            }}
          />
          <div className="adm-panel">
            <label className="adm-toggle">
              스토어에 공개
              <input type="checkbox" role="switch" name="visible" defaultChecked={product?.visible ?? true} />
            </label>
            <label className="adm-toggle">
              구매 가능
              <input
                type="checkbox"
                role="switch"
                name="available"
                defaultChecked={product?.available ?? true}
              />
            </label>
          </div>
          <button type="submit" className="adm-btn adm-large">
            {busy ? <Spinner /> : <Check size={18} />}
            {product ? '상품 저장' : '상품 등록'}
          </button>
        </div>
      </fieldset>
    </form>
  )
}
